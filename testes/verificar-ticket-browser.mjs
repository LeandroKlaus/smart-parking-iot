// Ensaio de navegador com API/MQTT e SQLite temporarios. Nunca usa a API 3000.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const runtime = process.env.TEST_RUNTIME_ROOT || path.dirname(path.dirname(process.execPath));
const require = createRequire(path.join(runtime, 'backend/package.json'));
const { connect } = require('mqtt');
const folder = mkdtempSync(path.join(tmpdir(), 'SP-ticket-browser-'));
const api = 'http://127.0.0.1:3300/api', site = 'http://127.0.0.1:3401';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let backend, browser, mqtt, pulse, cdp, log = '';
const states = new Map(['A-01', 'A-02', 'A-03'].map(id => [id, 'vacant']));
async function until(fn, label, timeout = 45000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { try { const value = await fn(); if (value) return value; } catch {} await sleep(100); }
  throw Error('Tempo esgotado: ' + label + '\n' + log.slice(-2000));
}
async function request(route, body) {
  const r = await fetch(api + route, {method: body === undefined ? 'GET' : 'POST',
    headers: {'Content-Type': 'application/json', 'x-hardware-key': 'teste-browser-isolado'},
    body: body === undefined ? undefined : JSON.stringify(body)});
  assert.equal(r.ok, true, route);
  return r.json();
}
function publish() {
  for (const [id, status] of states) mqtt.publish('parking/A/' + id, JSON.stringify({
    deviceId: 'esp32-' + id, valid: true, status, distanceCm: status === 'occupied' ? 35 : 90
  }));
}
class CDP {
  constructor(ws) {
    this.ws = ws; this.seq = 0; this.pending = new Map();
    ws.addEventListener('message', ev => {
      const data = JSON.parse(ev.data);
      const promise = this.pending.get(data.id);
      if (promise) { this.pending.delete(data.id); data.error ? promise.reject(Error(JSON.stringify(data.error))) : promise.resolve(data.result); }
    });
  }
  call(method, params = {}) {
    return new Promise((resolve, reject) => { const id = ++this.seq; this.pending.set(id, {resolve, reject}); this.ws.send(JSON.stringify({id, method, params})); });
  }
  async eval(expression) {
    const r = await this.call('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true, userGesture: true});
    if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  async navigate(url, selector) {
    await this.call('Page.navigate', {url});
    await until(() => this.eval(`Boolean(document.querySelector(${JSON.stringify(selector)}))`), 'pagina ' + url);
  }
}
async function click(text) {
  await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes(${JSON.stringify(text)})).click()`);
}
async function issue(plate) {
  await cdp.eval(`(() => { const input=document.querySelector('input[aria-label="Placa do veículo"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(plate)}); input.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await until(() => cdp.eval(`!Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('RETIRAR TICKET'))?.disabled`), 'botao habilitado');
  await click('RETIRAR TICKET');
  return until(async () => (await request('/tickets')).find(t => t.placa === plate), 'ticket ' + plate);
}
async function main() {
try {
  backend = spawn(process.execPath, [path.join(runtime, 'backend/dist/main.js')], {cwd: path.join(runtime, 'backend'), windowsHide: true,
    env: {...process.env, APP_MODE: 'hardware', HARDWARE_SPOTS: 'A-01,A-02,A-03', PORT: '3300', MQTT_PORT: '2883',
      DB_FILE: path.join(folder, 'isolado.db'), BACKUP_DIR: path.join(folder, 'backups'),
      OCCUPANCY_CONFIRM_SECONDS: '1', DEBOUNCE_SECONDS: '1', SENSOR_TIMEOUT_SECONDS: '3',
      HARDWARE_API_KEY: 'teste-browser-isolado', OPERATOR_KEY:'operador-isolado', RESERVATION_SECONDS:process.env.TEST_RESERVATION_SECONDS || '120', MQTT_USERNAME: 'teste', MQTT_PASSWORD: 'teste-isolado'}});
  backend.stdout.on('data', b => log += b); backend.stderr.on('data', b => log += b);
  await until(() => request('/hardware'), 'API isolada');
  await until(async () => (await fetch(site + '/app')).ok, 'frontend isolado');
  mqtt = connect('mqtt://127.0.0.1:2883', {username: 'teste', password: 'teste-isolado'});
  await once(mqtt, 'connect'); publish(); pulse = setInterval(publish, 350);
  await until(async () => (await request('/spots')).every(s => s.available), 'sensores de teste');
  browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
    '--headless=new', '--no-first-run', '--disable-extensions', '--disable-background-networking',
    '--remote-debugging-port=9223', '--user-data-dir=' + path.join(folder, 'browser'), 'about:blank'
  ], {windowsHide: true, stdio: 'ignore'});
  const target = await until(async () => (await (await fetch('http://127.0.0.1:9223/json/list')).json()).find(t => t.type === 'page'), 'navegador');
  const ws = new WebSocket(target.webSocketDebuggerUrl); await once(ws, 'open'); cdp = new CDP(ws);
  await cdp.call('Page.enable');
  await cdp.navigate(site + '/cancela', 'input');
  await until(() => cdp.eval(`document.body.textContent.includes('Vagas disponiveis agora: 3')`), 'tres vagas');
  const a = await issue('ABC1D23'); assert.equal(a.vaga, 'A-01');
  await until(() => cdp.eval(`Boolean(document.querySelector('.ticket-qr img'))`), 'QR renderizado');
  const qr = await cdp.eval(`fetch('/api/ticket-qr?ticket=${a.ticket}').then(r => r.json())`);
  assert.equal(qr.localOnly, false); assert(!/localhost|127\.0\.0\.1/.test(qr.url));
  assert.equal(new URL(qr.url).searchParams.get('ticket'), a.ticket);
  assert.match(new URL(qr.url).searchParams.get('token'), /^[a-f0-9]{48}$/);
  writeFileSync(path.join(folder, 'qr.png'), Buffer.from(qr.image.split(',')[1], 'base64'));
  writeFileSync(path.join(folder, 'qr-url.txt'), qr.url);
  if (process.env.TEST_EXPIRY_ONLY) {
    await cdp.navigate(qr.url, '.app-spot');
    assert(await cdp.eval(`Boolean(document.querySelector('.ticket-countdown'))`));
    await until(() => cdp.eval(`document.querySelector('.app-spot .big')?.textContent === 'Expirado'`), 'ticket expira na tela', 20000);
    assert.equal(await cdp.eval(`Boolean(document.querySelector('.ticket-countdown'))`), false);
    const elapsed = await cdp.eval(`document.querySelector('.ticket-elapsed strong').textContent`);
    assert.equal(elapsed, '00:00:' + String(process.env.TEST_RESERVATION_SECONDS).padStart(2,'0'));
    await sleep(1200);
    assert.equal(await cdp.eval(`document.querySelector('.ticket-elapsed strong').textContent`), elapsed, 'Duracao para apos expiracao');
    assert.equal(await cdp.eval(`document.querySelectorAll('a').length`), 0);
    console.log('APROVADO: expiracao ao vivo, contagem removida no encerramento e cronometro congelado. Banco temporario:',folder);
    return;
  }
  const b = await issue('DEF4G56'); assert.equal(b.vaga, 'A-02');
  const qrB = await cdp.eval(`fetch('/api/ticket-qr?ticket=${b.ticket}').then(r => r.json())`);
  await cdp.navigate(site + '/cancela?ticket=' + a.ticket, '.ticket-qr img');
  assert(await cdp.eval(`document.querySelector('.print-ticket').textContent.includes('ABC1D23')`));
  assert.equal((await request('/tickets')).length, 2, 'Reabrir QR nao emite outro ticket');
  await cdp.call('Emulation.setEmulatedMedia', {media: 'print'});
  assert(await cdp.eval(`document.querySelector('.ticket-qr img').getBoundingClientRect().width > 100`), 'QR visivel na impressao');
  assert.equal(await cdp.eval(`getComputedStyle(document.querySelector('.big-btn')).display`), 'none', 'Formulario nao aparece no ticket impresso');
  const pdf = await cdp.call('Page.printToPDF', {preferCSSPageSize: true});
  writeFileSync(path.join(folder, 'ticket.pdf'), Buffer.from(pdf.data, 'base64'));
  await cdp.call('Emulation.setEmulatedMedia', {media: ''});
  await cdp.navigate(qrB.url, '.app-spot');
  await until(() => cdp.eval(`document.querySelector('.app-spot .big')?.textContent === 'A-02'`), 'app ticket B');
  assert.equal(await cdp.eval(`Boolean(document.querySelector('.driver-notice'))`), false, 'Abrir nao dispara falso alerta');
  assert.equal(await cdp.eval(`document.querySelectorAll('a').length`), 0, 'Motorista sem links de navegacao operacional');
  assert(await cdp.eval(`Boolean(document.querySelector('.ticket-countdown'))`), 'Contagem regressiva exibida');
  const elapsed = await cdp.eval(`document.querySelector('.ticket-elapsed strong').textContent`);
  await sleep(1100);
  assert.notEqual(await cdp.eval(`document.querySelector('.ticket-elapsed strong').textContent`), elapsed, 'Duracao avanca');
  await click('Ativar som');
  await until(() => cdp.eval(`document.body.textContent.includes('Som ativado')`), 'gesto de ativacao de som');
  states.set('A-02', 'occupied'); publish();
  await request('/lpr', {placa: 'ABC1D23', local: 'A-02'});
  await until(() => cdp.eval(`document.querySelector('.driver-notice')?.textContent.includes('A-02 para A-01')`), 'alerta de realocacao ao vivo');
  assert.equal(await cdp.eval(`document.querySelector('.app-spot .big').textContent`), 'A-01');
  const screenshot = await cdp.call('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true});
  writeFileSync(path.join(folder, 'alerta.png'), Buffer.from(screenshot.data, 'base64'));
  await click('Entendi');
  await sleep(500); assert.equal(await cdp.eval(`Boolean(document.querySelector('.driver-notice'))`), false);
  await cdp.navigate(qrB.url, '.app-spot');
  assert.equal(await cdp.eval(`Boolean(document.querySelector('.driver-notice'))`), false, 'Reabrir historico nao repete som/alerta');
  await request('/vagas/proxima-disponivel?placa=GHI7J89'); // ocupa a ultima reserva disponivel
  states.set('A-01', 'occupied'); publish();
  await request('/lpr', {placa: 'JKL0M12', local: 'A-01'});
  await until(() => cdp.eval(`document.querySelector('.driver-notice')?.textContent.includes('fila')`), 'aviso de fila');
  states.set('A-02', 'vacant'); publish();
  await until(() => cdp.eval(`document.querySelector('.driver-notice')?.textContent.includes('nova vaga esta disponivel')`), 'aviso de nova vaga apos fila');
  assert.equal(await cdp.eval(`document.querySelector('.app-spot .big').textContent`), 'A-02');
  const driverOrigin = new URL(qrB.url).origin;
  const blocked = await cdp.eval(`fetch(${JSON.stringify(driverOrigin + '/cancela')}).then(r => r.status)`);
  assert.equal(blocked, 403, 'QR nao permite abrir a cancela no celular');
  assert.equal(await cdp.eval(`fetch('/api/backend/api/spots').then(r => r.status)`), 403, 'Proxy operacional bloqueado ao motorista');
  console.log('APROVADO: emissao pela tela, QR LAN, reabertura sem duplicar ticket, PDF, ativacao de som, WebSocket, realocacao, fila e nova vaga.');
  console.log('Artefatos isolados:', folder);
} finally {
  clearInterval(pulse); cdp?.ws.close();
  if (mqtt) await new Promise(r => mqtt.end(true, r));
  if (backend && backend.exitCode === null) { const exited = once(backend, 'exit'); backend.kill(); await exited; }
  if (browser && browser.exitCode === null) browser.kill();
}
}
await main();
