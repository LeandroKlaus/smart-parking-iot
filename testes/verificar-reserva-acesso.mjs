// Expiracao, presenca+identidade, recuperacao e isolamento. SQLite/API/MQTT temporarios.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = process.env.TEST_RUNTIME_ROOT;
assert(root, 'Informe TEST_RUNTIME_ROOT com o backend compilado de teste.');
const require = createRequire(path.join(root, 'backend/package.json'));
const { connect } = require('mqtt');
const { io } = createRequire(path.join(root, 'frontend/package.json'))('socket.io-client');
const folder = mkdtempSync(path.join(tmpdir(), 'SP-prazo-test-'));
const api = 'http://127.0.0.1:3300/api';
let server, mqtt, pulse, driver, log = '', checks = 0;
const states = new Map(['A-01', 'A-02', 'A-03'].map(id => [id, 'vacant']));
const sleep = ms => new Promise(r => setTimeout(r, ms));
function check(value, expected, message) { assert.deepEqual(value, expected, message); checks++; }
async function until(fn, label, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (await fn()) return; } catch {} await sleep(40); }
  throw Error('Tempo esgotado: ' + label + '\n' + log.slice(-1800));
}
async function request(route, body, auth = true) {
  const r = await fetch(api + route, {method: body === undefined ? 'GET' : 'POST',
    headers: {'Content-Type': 'application/json', ...(auth ? {'x-hardware-key': 'hardware-isolado'} : {})},
    body: body === undefined ? undefined : JSON.stringify(body)});
  return {status: r.status, data: await r.json()};
}
const view = async t => (await request('/app/' + t.ticket)).data;
const access = async t => (await request('/ticket-access/' + t.ticket)).data;
const allocate = async plate => (await request('/vagas/proxima-disponivel?placa=' + plate)).data;
const lpr = (plate, local) => request('/lpr', {placa: plate, local});
async function start() {
  server = spawn(process.execPath, [path.join(root, 'backend/dist/main.js')], {cwd: path.join(root, 'backend'), windowsHide: true,
    env: {...process.env, PORT:'3300', MQTT_PORT:'2883', APP_MODE:'hardware', HARDWARE_SPOTS:'A-01,A-02,A-03',
      MQTT_USERNAME:'teste', MQTT_PASSWORD:'senha-isolada', HARDWARE_API_KEY:'hardware-isolado', OPERATOR_KEY:'operador-isolado',
      DB_FILE:path.join(folder,'teste.db'), BACKUP_DIR:path.join(folder,'backups'),
      RESERVATION_SECONDS:'3', OCCUPANCY_CONFIRM_SECONDS:'1', DEBOUNCE_SECONDS:'1', SENSOR_TIMEOUT_SECONDS:'2'}});
  server.stdout.on('data', b => log += b); server.stderr.on('data', b => log += b);
  server.on('error', e => log += String(e));
  await until(async () => { if (server.exitCode !== null) throw Error(log); return (await request('/hardware')).status === 200; }, 'inicio', 60000);
  console.log('Backend isolado iniciado.');
}
async function stop() {
  if (server && server.exitCode === null) { const done = once(server, 'exit'); server.kill(); await done; }
  await sleep(150);
}
function publish() {
  for (const [id, status] of states) if (status) mqtt.publish('parking/A/' + id, JSON.stringify({
    deviceId: 'esp32-' + id, valid: true, status, distanceCm: status === 'occupied' ? 35 : 90,
  }));
}
async function client() {
  mqtt = connect('mqtt://127.0.0.1:2883', {username:'teste', password:'senha-isolada', reconnectPeriod:200});
  await once(mqtt, 'connect'); publish(); pulse = setInterval(publish, 200);
  await until(async () => (await request('/spots')).data.every(s => s.sensorOnline), 'sensores');
}
async function disconnect() { clearInterval(pulse); if (mqtt) await new Promise(r => mqtt.end(true, r)); }
try {
  await start(); await client();
  check((await request('/hardware')).data.reservationSeconds, 3);
  for (const route of ['/config','/hardware','/spots','/tickets','/historico']) check((await request(route, undefined, false)).status, 403);
  const a = await allocate('ABC1D23'), b = await allocate('DEF4G56');
  const av = await view(a), aa = await access(a), ba = await access(b);
  check(Date.parse(av.reservaExpiraEm) - Date.parse(av.emitidoEm), 3000, 'Prazo contado da emissao');
  check((await allocate('ABC1D23')).ticket, a.ticket, 'Repeticao reaproveita ticket');
  check((await view(a)).reservaExpiraEm, av.reservaExpiraEm, 'Releitura nao renova prazo');
  check((await request('/ticket-access/' + a.ticket, undefined, false)).status, 403);
  check((await request('/driver/' + a.ticket + '?token=' + aa.token, undefined, false)).status, 200);
  check((await request('/driver/' + b.ticket + '?token=' + aa.token, undefined, false)).status, 403);
  check((await request('/driver/' + a.ticket + '?token=invalido', undefined, false)).status, 403);
  check((await request('/app/' + a.ticket, undefined, false)).status, 403);
  const events = [];
  driver = io('http://127.0.0.1:3300', {transports:['websocket'], auth:{ticket:a.ticket,token:aa.token}, reconnection:false});
  driver.onAny((event, value) => events.push({event,value}));
  await once(driver, 'connect'); driver.emit('watch-ticket', b.ticket); driver.emit('sync-operator');
  states.set('A-02','occupied'); publish(); await lpr('DEF4G56','A-02');
  await until(async () => (await view(b)).status === 'estacionado', 'estacionamento identificado');
  check((await view(b)).reservaExpiraEm, null, 'Estacionamento cancela expiracao');
  await until(async () => (await view(a)).status === 'expirado', 'expiracao sem chegada');
  check((await request('/spots')).data.find(s => s.id === 'A-01').available, true, 'Reserva vencida libera vaga vazia');
  const ended = await view(a);
  check(ended.duracaoSegundos, 3); check(ended.vaga, null);
  await sleep(1100); check((await view(a)).duracaoSegundos, ended.duracaoSegundos, 'Cronometro encerrado');
  check((await view(b)).status, 'estacionado', 'Estacionado permanece ativo alem do prazo');
  check(events.every(e => e.event === 'ticket-update' && e.value.ticket === a.ticket), true, 'Motorista nao recebe painel/outros tickets');
  driver.close();
  states.set('A-02','vacant'); publish();
  await until(async () => (await view(b)).status === 'saiu', 'saida real');
  const bv = await view(b); check(!!bv.encerradoEm, true); await sleep(1100);
  check((await view(b)).duracaoSegundos, bv.duracaoSegundos, 'Saida congela duracao');
  const c = await allocate('GHI7J89'); await lpr('GHI7J89', c.vaga);
  await until(async () => (await view(c)).status === 'expirado', 'camera sozinha nao estaciona');
  const d = await allocate('JKL0M12'), da = await access(d);
  await disconnect(); await stop(); await sleep(3200); await start();
  check((await view(d)).status, 'expirado', 'Reinicio nao renova reserva vencida');
  check((await access(d)).token, da.token, 'Acesso individual persistido');
  check((await request('/spots')).data.some(s => s.available), false, 'Sem leitura nova, nao oferecer vaga');
  await client();
  const e = await allocate('MNO3P45'); await sleep(2200);
  states.set(e.vaga,'occupied'); publish(); await lpr('MNO3P45',e.vaga);
  await sleep(850);
  check((await view(e)).status !== 'expirado', true, 'Chegada iniciada no prazo pode concluir confirmacao');
  await until(async () => (await view(e)).status === 'estacionado', 'confirmacao na borda do prazo');
  const f = await allocate('PQR6S78'); states.set(f.vaga,'occupied'); publish();
  await sleep(1300); check((await view(f)).status, 'reservado', 'Sem identidade nao vincular ocupante ao titular');
  await until(async () => (await view(f)).status === 'expirado', 'Sem identificacao expira');
  const fs = (await request('/spots')).data.find(s => s.id === f.vaga);
  check(fs.status, 'occupied', 'Expiracao nao inventa ausencia'); check(fs.available, false);
  await lpr('PQR6S78',f.vaga); check((await view(f)).status,'expirado','Leitura tardia nao reativa ticket');
  const g = await allocate('STU9V01');
  states.set(g.vaga, null); await until(async () => (await view(g)).status === 'expirado','Expira mesmo com sensor offline');
  check((await request('/spots')).data.find(s => s.id === g.vaga).available, false);
  check(events.some(e => ['state','tickets','hardware','logs'].includes(e.event)), false, 'Motorista nao recebe sincronizacao nem logs da operacao');
  console.log(`APROVADO: ${checks} verificacoes de prazo, identidade, cronometro, reinicio e acesso individual. Banco temporario: ${folder}`);
} finally { driver?.close(); await disconnect(); await stop(); }
