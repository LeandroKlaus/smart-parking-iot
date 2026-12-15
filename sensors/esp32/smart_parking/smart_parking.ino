/* Smart Parking — nó físico individual, ESP32 WROOM 30 pinos.
 * TRIG GPIO 5; ECHO GPIO 18 ligado direto (sensor alimentado a 3,3 V na bancada; com ECHO de 5 V, usar divisor 1k/2k); GND comum.
 * Biblioteca PubSubClient. Configurar config.h a partir de config.example.h.
 * Não há geração de placas nem identificação por imagem no ESP32.
 */
#include <WiFi.h>
#include <PubSubClient.h>
#include "config.h"
#if !defined(SP_WIFI_SSID) || !defined(SP_WIFI_PASSWORD) || !defined(SP_SPOT) || !defined(SP_MQTT_HOST)
#error "Crie config.h a partir de config.example.h e configure esta placa antes de compilar."
#endif

constexpr int PIN_TRIG = 5, PIN_ECHO = 18;
constexpr int REQUIRED_READINGS = 5;
constexpr unsigned long SAMPLE_MS = 200, HEARTBEAT_MS = 15000, RECONNECT_MS = 3000;
constexpr unsigned long WIFI_RETRY_MS = 30000, WIFI_SETTLE_MS = 250;
WiFiClient network;
PubSubClient mqtt(network);
String topic, deviceId;
bool known = false, occupied = false, candidate = false, valid = false;
bool sensorErrorReported = false;
int consistent = 0, failures = 0;
float distanceCm = -1;
unsigned long sampled = 0, published = 0, mqttAttempt = 0, wifiAttempt = 0, sequence = 0;
bool wifiWasConnected = false, wifiRetryPending = false;
volatile int wifiDisconnectReason = 0;

void onWiFiEvent(WiFiEvent_t event, WiFiEventInfo_t info) {
  if (event == ARDUINO_EVENT_WIFI_STA_DISCONNECTED) {
    wifiDisconnectReason = info.wifi_sta_disconnected.reason;
  }
}

void beginWiFi() {
  Serial.printf("[WiFi] Conectando a %s; aguardando ate 30 s.\n", SP_WIFI_SSID);
  WiFi.begin(SP_WIFI_SSID, SP_WIFI_PASSWORD);
  wifiAttempt = millis();
}

void maintainWiFi(unsigned long now) {
  if (wifiDisconnectReason) {
    Serial.printf("[WiFi] Desconexao/falha, motivo=%d. Conferir rede 2,4 GHz, sinal e senha.\n", wifiDisconnectReason);
    wifiDisconnectReason = 0;
  }
  if (WiFi.status() == WL_CONNECTED) {
    if (!wifiWasConnected) {
      Serial.print("[WiFi] Conectado. IP do ESP32: "); Serial.println(WiFi.localIP());
      Serial.printf("[MQTT] Servidor: %s:%d; dispositivo: %s\n", SP_MQTT_HOST, SP_MQTT_PORT, deviceId.c_str());
    }
    wifiWasConnected = true;
    wifiRetryPending = false;
    return;
  }
  if (wifiWasConnected) {
    network.stop();
    wifiWasConnected = false;
    wifiAttempt = now - WIFI_RETRY_MS;
  }
  if (wifiRetryPending) {
    if (now - wifiAttempt >= WIFI_SETTLE_MS) {
      wifiRetryPending = false;
      beginWiFi();
    }
  } else if (now - wifiAttempt >= WIFI_RETRY_MS) {
    Serial.printf("[WiFi] Sem conexao (status=%d); encerrando tentativa antes de tentar novamente.\n", int(WiFi.status()));
    // Nao chamar reconnect enquanto o driver ainda esta conectando.
    WiFi.disconnect(false, false);
    wifiAttempt = millis();
    wifiRetryPending = true;
  }
}

void publishState() {
  if (!mqtt.connected()) return;
  String status = !valid ? "error" : (occupied ? "occupied" : "vacant");
  String payload = "{\"deviceId\":\"" + deviceId + "\",\"status\":\"" + status +
    "\",\"valid\":" + (valid ? "true" : "false") + ",\"distanceCm\":" +
    (valid ? String(distanceCm, 2) : String("null")) + ",\"uptimeMs\":" + String(millis()) +
    ",\"rssi\":" + String(WiFi.RSSI()) + ",\"thresholdCm\":" + String(SP_THRESHOLD_CM, 1) + ",\"seq\":" + String(++sequence) +
    (valid ? "}" : ",\"error\":\"Sem eco válido; verificar alvo, faixa útil e conexão\"}");
  // Sem retain: o servidor só aceita leitura ao vivo no modo hardware.
  if (mqtt.publish(topic.c_str(), payload.c_str(), false)) {
    published = millis(); Serial.println(topic + " " + payload);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT); pinMode(PIN_ECHO, INPUT);
  digitalWrite(PIN_TRIG, LOW);
  deviceId = String("esp32-") + SP_SPOT;
  topic = String("parking/") + SP_SECTOR + "/" + SP_SPOT;
  Serial.println("\n=== SMART PARKING ===");
  Serial.printf("[SENSOR] Vaga: %s | TRIG: %d | ECHO: %d | Limiar: %.1f cm\n", SP_SPOT, PIN_TRIG, PIN_ECHO, SP_THRESHOLD_CM);
  Serial.println("[SENSOR] Aguardando respostas do sensor...");
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(false); // A retomada e controlada por maintainWiFi.
  WiFi.onEvent(onWiFiEvent);
  beginWiFi();
  mqtt.setServer(SP_MQTT_HOST, SP_MQTT_PORT);
  mqtt.setKeepAlive(20); mqtt.setSocketTimeout(2); mqtt.setBufferSize(512);
}

void loop() {
  unsigned long now = millis();
  maintainWiFi(now);
  if (WiFi.status() == WL_CONNECTED && !mqtt.connected() && now - mqttAttempt >= RECONNECT_MS) {
    mqttAttempt = now;
    String will = "{\"deviceId\":\"" + deviceId + "\",\"status\":\"offline\",\"valid\":false}";
    if (mqtt.connect(deviceId.c_str(), SP_MQTT_USER, SP_MQTT_PASSWORD, topic.c_str(), 1, false, will.c_str())) {
      Serial.println("[MQTT] Conectado ao servidor.");
      if (known || failures >= REQUIRED_READINGS) publishState();
    } else {
      Serial.printf("[MQTT] Falha, codigo=%d. Conferir IP do notebook, servidor e credenciais MQTT.\n", mqtt.state());
    }
  }
  if (WiFi.status() == WL_CONNECTED) mqtt.loop();
  if (now - sampled < SAMPLE_MS) { delay(2); return; }
  sampled = now;
  digitalWrite(PIN_TRIG, LOW); delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH); delayMicroseconds(10); digitalWrite(PIN_TRIG, LOW);
  unsigned long duration = pulseIn(PIN_ECHO, HIGH, 30000);
  float cm = duration * 0.0343f / 2.0f;
  if (!duration || cm <= 0 || cm > 600) {
    consistent = 0;
    if (failures < REQUIRED_READINGS) failures++;
    if (failures >= REQUIRED_READINGS && !sensorErrorReported) {
      sensorErrorReported = true;
      valid = false;
      Serial.println("[SENSOR] AVISO: cinco leituras sem eco valido. Confira alvo, alimentacao e ligacoes.");
      Serial.println("[SENSOR] Ausencia de eco NAO significa vaga vazia.");
      publishState();
    }
  } else {
    if (sensorErrorReported) Serial.println("[SENSOR] Eco recuperado.");
    sensorErrorReported = false;
    failures = 0;
    bool reading = cm < SP_THRESHOLD_CM;
    Serial.printf("[SENSOR] RESPOSTA RECEBIDA | Distancia: %.1f cm | Leitura bruta: %s\n", cm, reading ? "PRESENCA" : "AUSENCIA");
    if (consistent && reading == candidate) { if (consistent < REQUIRED_READINGS) consistent++; }
    else { candidate = reading; consistent = 1; }
    distanceCm = cm;
    if (consistent >= REQUIRED_READINGS && (!known || !valid || reading != occupied)) {
      occupied = reading; known = true; valid = true; publishState();
      Serial.printf("[SENSOR] Cinco leituras consistentes: %s. O servidor aplica os tempos de confirmacao.\n", occupied ? "PRESENCA" : "AUSENCIA");
    }
  }
  if ((known || failures >= REQUIRED_READINGS) && millis() - published >= HEARTBEAT_MS) publishState();
}
