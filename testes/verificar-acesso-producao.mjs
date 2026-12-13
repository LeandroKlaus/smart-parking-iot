// Build real, portas isoladas e banco temporario; nenhuma escrita na operacao.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir, networkInterfaces } from 'node:os';
import path from 'node:path';
const root = process.env.TEST_RUNTIME_ROOT;
assert(root);
const folder = mkdtempSync(path.join(tmpdir(), 'SP-prod-acesso-'));
const key = 'chave-runtime-diferente-build';
const env = {...process.env, PORT:'3300', MQTT_PORT:'2883', APP_MODE:'demo',
  DB_FILE:path.join(folder,'teste.db'), BACKUP_DIR:path.join(folder,'backup'),
  OPERATOR_KEY:key, HARDWARE_API_KEY:'', SERVER_API_URL:'http://127.0.0.1:3300', NEXT_TELEMETRY_DISABLED:'1'};
let logs='';
const processes=[];
function start(args, cwd) {
  const p=spawn(process.execPath,args,{cwd,env,windowsHide:true}); processes.push(p);
  p.stdout.on('data',b=>logs+=b); p.stderr.on('data',b=>logs+=b); return p;
}
async function ready(url, headers={}) {
  for(let n=0;n<200;n++) {try {const r=await fetch(url,{headers});if(r.ok)return;}catch{} await new Promise(r=>setTimeout(r,200));}
  throw Error(logs.slice(-3000));
}
try {
  start(['dist/main.js'],path.join(root,'backend'));
  start(['node_modules/next/dist/bin/next','start','-p','3401','-H','0.0.0.0'],path.join(root,'frontend'));
  await ready('http://127.0.0.1:3300/api/config',{'x-operator-key':key});
  await ready('http://localhost:3401/app');
  const bootstrap=await fetch('http://localhost:3401/operador',{redirect:'manual'});
  assert.equal(bootstrap.status,307);
  assert(bootstrap.headers.get('set-cookie').includes('sp_operator='+key));
  const headers={cookie:'sp_operator='+key};
  assert.equal((await fetch('http://localhost:3401/cancela',{headers})).status,200);
  assert.equal((await fetch('http://localhost:3401/api/backend/api/config',{headers})).status,200);
  assert.equal((await fetch('http://localhost:3401/api/backend/api/config')).status,403);
  const lan=Object.values(networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal&&a.address.startsWith('192.168.'))?.address;
  assert(lan,'Rede local necessaria para verificar cliente remoto');
  assert.equal((await fetch(`http://${lan}:3401/cancela`)).status,403);
  assert.equal((await fetch(`http://${lan}:3401/operador`,{headers:{'x-forwarded-for':'127.0.0.1'}})).status,403);
  const ticket=await (await fetch('http://127.0.0.1:3300/api/vagas/proxima-disponivel?placa=ABC1D23',{headers:{'x-operator-key':key}})).json();
  assert(ticket.ticket);
  const qr=await (await fetch('http://localhost:3401/api/ticket-qr?ticket='+ticket.ticket,{headers})).json();
  assert(qr.url && new URL(qr.url).searchParams.get('token')?.length===48);
  const token=new URL(qr.url).searchParams.get('token');
  assert.equal((await fetch(`http://127.0.0.1:3300/api/driver/${ticket.ticket}?token=${token}`)).status,200);
  assert.equal((await fetch('http://127.0.0.1:3300/api/tickets')).status,403);
  console.log('Build de producao: acesso local, isolamento remoto, QR e chave em runtime aprovados.');
} finally { for(const p of processes.reverse()) {if(p.exitCode===null)spawn('taskkill',['/PID',String(p.pid),'/T','/F'],{windowsHide:true});} }
