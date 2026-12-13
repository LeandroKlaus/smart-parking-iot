import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { connect, MqttClient } from 'mqtt';
import { ParkingService } from './parking.service';

// O backend tb é um cliente MQTT: ele se conecta no broker embarcado (aedes)
// que roda aqui mesmo no processo. Os ESP32 (ou o simulador) publicam em
// parking/<setor>/<vaga> e a gente escuta e trata cada leitura.
// Payload: {"status":"occupied"|"vacant"} e, opcionalmente, "placa" (se o no
// tiver camera, tipo um ESP32-CAM ou um Raspberry com LPR).
@Injectable()
export class MqttService implements OnModuleInit, OnModuleDestroy {
  private client: MqttClient;
  private startup?: NodeJS.Timeout;

  constructor(private config: ConfigService, private parking: ParkingService) {}

  onModuleInit() {
    const port = this.config.get('MQTT_PORT', '1883');
    // espera um tiquinho pro broker subir a porta antes de tentar conectar
    this.startup = setTimeout(() => {
      this.client = connect(`mqtt://127.0.0.1:${port}`, { clientId: 'smart-parking-server', reconnectPeriod: 2000,
        username: this.config.get('MQTT_USERNAME'), password: this.config.get('MQTT_PASSWORD') });
      this.client.on('connect', () => {
        this.client.subscribe('parking/+/+', (err) => {
          if (err) console.error('[MQTT-client] erro:', err.message);
          else console.log('[MQTT-client] assinando parking/#');
        });
      });
      this.client.on('message', async (topic, payload, packet) => {
        const parts = topic.split('/');
        if (parts.length !== 3 || parts[0] !== 'parking' || payload.length > 2048) return;
        const s = this.parking.getSpot(parts[2]);
        if (!s || s.sector !== parts[1]) return;
        if (this.parking.isHardware && packet.retain) return;
        try {
          const data = JSON.parse(payload.toString());
          if (!data || !['occupied', 'vacant', 'error', 'offline'].includes(data.status)) return;
          if (this.parking.isHardware) {
            if (data.deviceId !== `esp32-${s.id}`) return;
            if (['occupied', 'vacant'].includes(data.status) &&
                (data.valid !== true || typeof data.distanceCm !== 'number' || !Number.isFinite(data.distanceCm) || data.distanceCm <= 0 || data.distanceCm > 600)) return;
          }
          if (data.placa !== undefined && (typeof data.placa !== 'string' || !/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(data.placa))) return;
          await this.parking.receiveHardware(s.id, data);
        } catch (e) { console.error('[MQTT] Mensagem inválida ou falha de processamento:', e.message); }
      });
      this.client.on('error', (e) => console.error('[MQTT-client]', e.message));
    }, 500);
  }

  onModuleDestroy() { clearTimeout(this.startup); this.client?.end(true); }
}
