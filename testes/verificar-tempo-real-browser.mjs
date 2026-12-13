// Navegador + MQTT reais, com API, portas e SQLite isolados da bancada.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, mkdirSync, cpSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = process.env.TEST_RUNTIME_ROOT;
assert(root, 'Informe TEST_RUNTIME_ROOT com dependencias e backend compilado.');
const require = createRequire(path.join(root, 'backend/package.json'));
const { connect } = require('mqtt');
const folder = mkdtempSync(path.join(tmpdir(), 'SP-realtime-'));
const frontFolder = path.join(folder, 'frontend'); mkdirSync(frontFolder);
for (const name of ['pages','components','lib','styles','next.config.js','next-env.d.ts','tsconfig.json','package.json','middleware.ts']) {
  cpSync(path.join(root, 'frontend', name), path.join(frontFolder, name), {recursive:true});
}
symlinkSync(path.join(root, 'frontend/node_modules'), path.join(frontFolder, 'node_modules'), 'junction');
const api = 'http://127.0.0.1:3300/api', site = 'http://localhost:3401';
const states = new Map([['A-01',{status:'vacant',distanceCm:90}],['A-03',{status:'vacant',distanceCm:90}]]);
let backend, frontend, browser, mqtt, ws, pulse, output = '', count = 0;
const pending = new Map(); let sequence = 0;
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function until(fn,label,timeout=45000) {
  const deadline=Date.now()+timeout;
  while(Date.now()<deadline) {try {const result=await fn();if(result)return result;}catch{}await sleep(50);}
  throw Error('Tempo esgotado: '+label+'\n'+output.slice(-1600));
}
async function request(route) {
  const response=await fetch(api+route,{headers:{'x-hardware-key':'realtime-isolado'}});
  if(!response.ok)throw Error('API: '+response.status);
  return response.json();
}
async function startBackend() {
  backend=spawn(process.execPath,[path.join(root,'backend/dist/main.js')],{cwd:path.join(root,'backend'),windowsHide:true,
    env:{...process.env,APP_MODE:'hardware',HARDWARE_SPOTS:'A-01,A-02,A-03',PORT:'3300',MQTT_PORT:'2883',
      DB_FILE:path.join(folder,'isolado.db'),BACKUP_DIR:path.join(folder,'backups'),HARDWARE_API_KEY:'realtime-isolado',
      OPERATOR_KEY:'operador-realtime',MQTT_USERNAME:'teste',MQTT_PASSWORD:'realtime-teste',
      OCCUPANCY_CONFIRM_SECONDS:'1',DEBOUNCE_SECONDS:'2',SENSOR_TIMEOUT_SECONDS:'3'}});
  backend.stdout.on('data',b=>output+=b);backend.stderr.on('data',b=>output+=b);
  await until(()=>request('/hardware'),'backend');
}
async function stopBackend() {const done=once(backend,'exit');backend.kill();await done;}
function publish() {
  if(!mqtt?.connected)return;
  for(const [id,reading] of states)mqtt.publish('parking/A/'+id,JSON.stringify({deviceId:'esp32-'+id,
    valid:['vacant','occupied'].includes(reading.status),...reading}));
}
function call(method,params={}) {
  return new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
}
async function evaluate(expression) {
  const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;
}
async function navigate(route) {
  await evaluate('window.__previousDocument=true');await call('Page.navigate',{url:site+route});
  await until(()=>evaluate(`!window.__previousDocument && location.pathname===${JSON.stringify(route)} && !!window.next?.router?.isReady`),'pagina '+route);
}
async function text(selector) {return evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent || ''`);}
const a01='[data-spot="A-01"]',a03='[data-spot="A-03"]';
try {
  await startBackend();
  mqtt=connect('mqtt://127.0.0.1:2883',{username:'teste',password:'realtime-teste',reconnectPeriod:200});
  await once(mqtt,'connect');publish();pulse=setInterval(publish,400);
  frontend=spawn(process.execPath,[path.join(root,'frontend/node_modules/next/dist/bin/next'),'dev','-p','3401','-H','127.0.0.1'],{
    cwd:frontFolder,windowsHide:true,env:{...process.env,NEXT_PUBLIC_API_URL:'http://localhost:3300',
      SERVER_API_URL:'http://127.0.0.1:3300',OPERATOR_KEY:'operador-realtime'}});
  frontend.stdout.on('data',b=>output+=b);frontend.stderr.on('data',b=>output+=b);
  await until(async()=>(await fetch(site+'/app')).ok,'frontend',90000);
  browser=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',[
    '--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9226','--user-data-dir='+path.join(folder,'edge'),'about:blank'
  ],{windowsHide:true,stdio:'ignore'});
  const target=await until(async()=>(await(await fetch('http://127.0.0.1:9226/json/list')).json()).find(t=>t.type==='page'),'Edge');
  ws=new WebSocket(target.webSocketDebuggerUrl);await once(ws,'open');
  ws.addEventListener('message',event=>{const data=JSON.parse(event.data),promise=pending.get(data.id);
    if(promise){pending.delete(data.id);data.error?promise.reject(Error(JSON.stringify(data.error))):promise.resolve(data.result);}});
  await call('Page.enable');await navigate('/');
  await until(async()=>(await text(a01+' .sensor-reading')).includes('90.0 cm'),'leitura inicial');
  assert.equal(await text('.stat.free .v'),'2');count++;
  assert(await evaluate(`document.querySelector('[data-spot="A-02"]').classList.contains('unavailable')`));count++;
  states.set('A-01',{status:'occupied',distanceCm:35});publish();
  await until(async()=>(await text(a01+' .spot-status')).includes('Confirmando'),'confirmacao ao vivo');count++;
  assert((await text(a01+' .sensor-reading')).includes('35.0 cm'));count++;
  await until(async()=>(await text(a01+' .spot-status'))==='Ocupada','ocupacao');count++;
  states.set('A-01',{status:'vacant',distanceCm:100});publish();
  await until(async()=>(await text(a01+' .spot-status')).includes('vacância'),'vacancia ao vivo');count++;
  assert((await text(a01+' .sensor-reading')).includes('Sem presença'));count++;
  assert.equal(await text('.stat.free .v'),'1','Ausencia ainda precisa cumprir vacancia');count++;
  await until(async()=>(await text(a01+' .spot-status'))==='Livre','liberacao apos temporizador');count++;
  states.set('A-03',{status:'error',distanceCm:null,error:'Sem eco de teste'});publish();
  await until(async()=>(await text(a03+' .spot-status')).includes('Sem leitura'),'falha ao vivo');count++;
  states.set('A-03',{status:'vacant',distanceCm:90});publish();
  await until(async()=>(await text(a03+' .spot-status'))==='Livre','recuperacao');count++;
  await until(async()=>(await text('.log')).includes('A-01: vacant'),'log MQTT');count++;
  await navigate('/hardware');
  await until(()=>evaluate(`document.querySelectorAll('tbody tr').length>0`),'historico inicial');
  states.set('A-01',{status:'vacant',distanceCm:111.3});const sent=Date.now();publish();
  await until(()=>evaluate(`Array.from(document.querySelectorAll('tbody tr')).some(row=>row.textContent.includes('111.3'))`),'historico por evento',2500);
  assert(Date.now()-sent<2500);count++;
  await navigate('/');
  await until(async()=>(await text('.log')).includes('A-01: vacant'),'log restaurado ao abrir painel');count++;
  await evaluate('window.__sameDocument=true');await stopBackend();
  await until(async()=>(await text('.status-pill')).includes('Sem conexao'),'desconexao visivel');count++;
  await startBackend();await until(()=>mqtt.connected,'MQTT reconectado');publish();
  await until(async()=>(await text('.status-pill')).includes('Backend conectado')&&(await text(a01+' .sensor-reading')).includes('111.3 cm'),'reconexao sem recarregar');
  assert.equal(await evaluate('window.__sameDocument'),true);count++;
  console.log(`APROVADO: ${count} verificacoes de MQTT ate o navegador, confirmacao, vacancia, log, falha, recuperacao e reconexao. Banco temporario: ${folder}`);
} finally {
  clearInterval(pulse);if(mqtt)await new Promise(r=>mqtt.end(true,r));
  if(ws?.readyState===WebSocket.OPEN){try{await call('Browser.close');}catch{}ws.close();}
  browser?.kill();frontend?.kill();if(backend?.exitCode===null)await stopBackend();
  writeFileSync(path.join(folder,'servidores.log'),output);
}
