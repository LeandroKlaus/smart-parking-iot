// Integração de software com clientes MQTT/HTTP reais e recuperação após queda.
// Usa banco temporário próprio. Não mede sensor nem reconhecimento de imagem.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const root = process.env.TEST_RUNTIME_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'backend/package.json'));
const { connect } = require('mqtt');
const { io } = createRequire(path.join(root, 'frontend/package.json'))('socket.io-client');
const Database = require('better-sqlite3');
const folder = mkdtempSync(path.join(tmpdir(), 'sp-hardware-'));
const port = Number(process.env.TEST_API_PORT || 3300), mqttPort = Number(process.env.TEST_MQTT_PORT || 2883);
const api = `http://127.0.0.1:${port}`;
const key = 'chave-isolada-do-teste-hardware';
let server, mqtt, socket, heartbeat;
let log = '', checks = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function check(actual, expected, message) { assert.deepEqual(actual, expected, message); checks++; }
async function request(url, body, authorized = true) {
  const response = await fetch(api+'/api'+url, { method: body === undefined ? 'GET' : 'POST',
    headers:{'Content-Type':'application/json', ...(authorized ? {'x-hardware-key':key} : {})}, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: await response.json() };
}
async function start() {
  server = spawn(process.execPath, [path.join(root,'backend/dist/main.js')], {cwd: path.join(root,'backend'), windowsHide:true,
    env:{...process.env, APP_MODE:'hardware', HARDWARE_SPOTS:'A-01,A-02,A-03', PORT:String(port), MQTT_PORT:String(mqttPort),
      DB_FILE:path.join(folder,'hardware.db'), BACKUP_DIR:path.join(folder,'backups'), OCCUPANCY_CONFIRM_SECONDS:'1', DEBOUNCE_SECONDS:'1',
      SENSOR_TIMEOUT_SECONDS:'3', HARDWARE_API_KEY:key, MQTT_USERNAME:'teste', MQTT_PASSWORD:'senha-isolada-do-teste'} });
  server.stdout.on('data', b => log+=b); server.stderr.on('data', b => log+=b);
  for (let i=0;i<150;i++) {
    if (server.exitCode !== null) throw Error(log);
    try { if ((await request('/hardware')).status===200) { await sleep(800); return; } } catch {}
    await sleep(100);
  }
  throw Error('Servidor não iniciou: '+log);
}
async function stop() {
  if (server && server.exitCode===null) { const exited=once(server,'exit'); server.kill(); await exited; }
  await sleep(200);
}
const states = new Map(['A-01','A-02','A-03'].map(s => [s,'vacant']));
function payload(spot, status) { return {deviceId:`esp32-${spot}`,status,valid:['occupied','vacant'].includes(status),distanceCm:status==='occupied'?35:90}; }
async function publish(spot, status, extra={}) {
  await new Promise((resolve,reject)=>mqtt.publish(`parking/A/${spot}`, JSON.stringify({...payload(spot,status),...extra}),{qos:1},e=>e?reject(e):resolve()));
  await sleep(80);
}
async function setupClient() {
  mqtt=connect(`mqtt://127.0.0.1:${mqttPort}`, {username:'teste',password:'senha-isolada-do-teste',reconnectPeriod:300});
  await once(mqtt,'connect');
}
function startHeartbeat() { heartbeat=setInterval(()=>{for (const [spot,status] of states) if(status) mqtt.publish(`parking/A/${spot}`,JSON.stringify(payload(spot,status)));},400); }
async function teardownClient() { clearInterval(heartbeat); if (mqtt) await new Promise(r=>mqtt.end(true,r)); }
async function spot(id) { return (await request('/spots')).data.find(s=>s.id===id); }
async function view(id) { return (await request('/app/'+id)).data; }
try {
  await start();
  check((await request('/spots')).data.length,3);
  check((await request('/spots')).data.every(s=>!s.available),true,'Não ofertar sensores desconhecidos');
  for(const endpoint of ['/reset','/sensor/A-01','/demo/start','/sim/start']) check((await request(endpoint,{status:'occupied'})).status,403);
  check((await request('/vagas/proxima-disponivel')).status,400);
  check((await request('/lpr',{placa:'ABC1D23',local:'entrada'},false)).status,403);
  await setupClient();
  await publish('A-01','vacant',{deviceId:'esp32-OUTRO'});
  check((await spot('A-01')).available,false,'Identidade incorreta deve ser descartada');
  for(const id of states.keys()) await publish(id,'vacant');
  startHeartbeat();
  check((await request('/spots')).data.every(s=>s.available),true);
  const a=(await request('/lpr',{placa:'ABC1D23',local:'entrada'})).data;
  const b=(await request('/lpr',{placa:'DEF2G34',local:'entrada'})).data;
  check(a.vaga,'A-01'); check(b.vaga,'A-02');
  check((await request('/lpr',{placa:'ABC1D23',local:'entrada'})).data.ticket,a.ticket,'Repetição idempotente');
  socket=io(api,{transports:['websocket'],extraHeaders:{'x-hardware-key':key}}); await once(socket,'connect');
  const updates=[]; socket.on('ticket-update',v=>updates.push(v)); socket.emit('watch-ticket',b.ticket);
  await request('/lpr',{placa:a.placa,local:'A-02'});
  states.set('A-02','occupied'); await publish('A-02','occupied'); await sleep(1200);
  check((await view(a.ticket)).vaga,'A-02'); check((await view(b.ticket)).vaga,'A-01');
  check(updates.some(u=>u.ticket===b.ticket&&u.vaga==='A-01'),true,'Realocação enviada por Socket.IO');
  states.set('A-03','occupied'); await publish('A-03','occupied');
  states.set('A-03',null); await publish('A-03','error',{distanceCm:null,error:'Sem eco'}); await sleep(1200);
  check((await spot('A-03')).status,'confirming','Falha suspende confirmação');
  check((await spot('A-03')).available,false);
  states.set('A-03','vacant'); await publish('A-03','vacant'); check((await spot('A-03')).status,'free');
  states.set('A-02','vacant'); await publish('A-02','vacant');
  check((await view(a.ticket)).status,'saiu');
  states.set('A-02',null); await publish('A-02','offline'); await sleep(1200);
  check((await spot('A-02')).status,'cooldown','Desconexão impede reoferta');
  states.set('A-02','vacant'); await publish('A-02','vacant'); await sleep(1200);
  check((await spot('A-02')).available,true);
  states.set('A-03',null); await sleep(4200);
  check((await spot('A-03')).available,false,'Timeout de heartbeat impede alocação');
  check((await spot('A-03')).status,'free','Falha preserva estado operacional');
  const backup=await request('/banco/backup',{});
  check(backup.status,201); check(existsSync(backup.data.arquivo),true);
  const db=new Database(backup.data.arquivo,{readonly:true});
  check(db.pragma('integrity_check',{simple:true}),'ok');
  check(db.prepare('SELECT COUNT(*) n FROM tickets').get().n,2);
  check(db.prepare('SELECT COUNT(*) n FROM hardware_readings').get().n>0,true); db.close();
  // Queda durante confirmação. Estado deve sobreviver; contagem não avança sem nova leitura física.
  await publish('A-03','occupied'); await teardownClient(); socket.disconnect(); await stop();
  await start();
  check((await view(b.ticket)).vaga,'A-01');
  check((await view(a.ticket)).status,'saiu');
  check((await spot('A-01')).available,false,'Reinício exige reconciliação com o sensor');
  await sleep(1200); check((await spot('A-03')).status,'confirming');
  states.set('A-03','occupied'); await setupClient();
  startHeartbeat();
  for(const [id,status] of states) if(status) await publish(id,status);
  await sleep(1200); check((await spot('A-03')).status,'occupied');
  const newer=(await request('/lpr',{placa:a.placa,local:'entrada'})).data;
  check(newer.ticket!==a.ticket,true,'Identificadores não são reutilizados após reinício');
  check((await request('/hardware/leituras')).data.length>0,true);
  check((await request('/historico')).data.length>0,true);
  check((await request('/hardware/camera',{local:'A-02',online:true})).status,201);
  check((await request('/hardware')).data.cameras.find(c=>c.local==='A-02').online,true);
  check((await request('/hardware/camera',{local:'A-02',online:false,error:'Leitor encerrado'})).status,201);
  check((await request('/hardware')).data.cameras.find(c=>c.local==='A-02').online,false);
  // Ocupante identificado sem ticket, depois da confirmação; titular vai à fila.
  states.set('A-01','occupied'); await publish('A-01','occupied'); await sleep(1200);
  await request('/lpr',{placa:'JKL4M56',local:'A-01'});
  check((await spot('A-01')).placa,'JKL4M56');
  check((await view(b.ticket)).status,'aguardando');
  await teardownClient(); await stop(); await start();
  check((await view(b.ticket)).status,'aguardando','Fila persiste após queda');
  await setupClient(); startHeartbeat();
  for(const [id,status] of states) if(status) await publish(id,status);
  states.set('A-03','vacant'); await publish('A-03','vacant'); await sleep(1200);
  check((await view(b.ticket)).vaga,'A-03','Fila recuperada recebe próxima vaga física');
  check((await view(b.ticket)).status,'reservado');
  console.log(JSON.stringify({resultado:'aprovado',assercoes:checks,bancoTemporario:folder},null,2));
} catch(e) {
  console.error(e); console.error(log); process.exitCode=1;
} finally {
  clearInterval(heartbeat); socket?.disconnect(); await teardownClient(); await stop();
  writeFileSync(path.join(folder,'servidor.log'),log);
}
