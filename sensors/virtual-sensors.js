// Simulador da frota de ESP32. Publica "occupied"/"vacant" no MQTT do mesmo
// jeitinho que o hardware faria, pra dar pra mostrar tudo funcionando sem
// ter as placas na mao.
//
// Uso:  MQTT_URL=mqtt://localhost:1883 node virtual-sensors.js

const mqtt = require('mqtt');

const URL = process.env.MQTT_URL || 'mqtt://localhost:1883';
const SECTORS = ['A', 'B', 'C'];
const PER_SECTOR = 12;

// monta a lista de vagas (mesmos ids do backend)
const spots = [];
for (const sec of SECTORS) {
  for (let i = 1; i <= PER_SECTOR; i++) {
    spots.push({ id: `${sec}-${String(i).padStart(2, '0')}`, sector: sec, occupied: false });
  }
}

const client = mqtt.connect(URL);

client.on('connect', () => {
  console.log(`[sensores] conectado ao broker ${URL}`);
  console.log(`[sensores] ${spots.length} sensores ESP32 virtuais ativos`);
  loop();
});
client.on('error', (e) => console.error('[sensores] erro:', e.message));

function publish(spot, status) {
  const topic = `parking/${spot.sector}/${spot.id}`;
  const payload = JSON.stringify({ status, ts: Date.now() });
  client.publish(topic, payload);
  console.log(`-> ${topic}  ${payload}`);
}

// de tempos em tempos uns sensores mudam de estado no aleatorio, imitando
// carro chegando e saindo do patio.
function loop() {
  setInterval(() => {
    const spot = spots[(Math.random() * spots.length) | 0];
    if (!spot.occupied && Math.random() < 0.5) {
      spot.occupied = true;
      publish(spot, 'occupied');
    } else if (spot.occupied && Math.random() < 0.4) {
      spot.occupied = false;
      publish(spot, 'vacant');
    }
  }, 1200);
}

process.on('SIGINT', () => { client.end(); process.exit(0); });
