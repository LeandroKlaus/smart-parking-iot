import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../frontend/package.json', import.meta.url));
const { io } = require('socket.io-client');
const api = process.env.DEMO_API || 'http://localhost:3000';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function request(path, method = 'GET') {
  const response = await fetch(api + '/api' + path, { method });
  const body = await response.json();
  assert.ok(response.ok, `${path}: ${JSON.stringify(body)}`);
  return body;
}

const socket = io(api, { transports: ['websocket'], reconnection: false });
const stages = new Set();
const driverEvents = [];
const states = [];
socket.on('demo', (state) => {
  if (!stages.has(state.stage)) console.log(`Etapa ${state.stage}: ${state.message}`);
  stages.add(state.stage);
});
socket.on('ticket-update', (state) => driverEvents.push(state));
socket.on('state', (state) => states.push(state));
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WebSocket não conectou')), 10000);
    socket.once('connect', () => { clearTimeout(timer); resolve(); });
    socket.once('connect_error', (error) => { clearTimeout(timer); reject(error); });
  });
  const baseline = await request('/relatorios/ocupacao');
  const started = await request('/demo/start', 'POST');
  assert.equal(started.tickets.length, 2);
  for (const ticket of started.tickets) socket.emit('watch-ticket', ticket.ticket);
  for (const path of ['/demo/start', '/sim/start', '/sim/incidente', '/vagas/proxima-disponivel']) {
    const response = await fetch(api + '/api' + path, { method: path.includes('proxima') ? 'GET' : 'POST' });
    assert.equal(response.status, 409, 'Não deve permitir operação concorrente: ' + path);
  }
  const deadline = Date.now() + 100000;
  let status;
  do {
    await sleep(600);
    status = await request('/demo/status');
    assert.equal(status.error, false, status.message);
    assert.ok(Date.now() < deadline, 'Tempo excedido');
  } while (status.running);
  assert.equal(status.stage, 8);
  assert.deepEqual([...stages].sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
  const spots = await request('/spots');
  assert.equal(spots.filter((spot) => spot.status === 'free').length, 36);
  const report = await request('/relatorios/ocupacao');
  assert.equal(report.falsosPositivos, baseline.falsosPositivos + 1);
  assert.equal(report.realocacoes, baseline.realocacoes + 1);
  for (const [i, ticket] of started.tickets.entries()) {
    const view = await request('/app/' + ticket.ticket);
    assert.equal(view.status, 'saiu');
    assert.equal(view.vaga, i === 0 ? 'A-02' : 'A-01');
    assert.ok(driverEvents.some((event) => event.ticket === ticket.ticket && event.status === 'estacionado'));
    assert.ok(driverEvents.some((event) => event.ticket === ticket.ticket && event.status === 'saiu'));
  }
  assert.ok(states.some((snapshot) => snapshot.some((spot) => spot.status === 'confirming')));
  assert.ok(states.some((snapshot) => snapshot.some((spot) => spot.status === 'cooldown')));
  console.log('Fluxo completo aprovado: REST, WebSocket, realocação, saídas, histórico e 36 vagas livres.');

  await request('/demo/start', 'POST');
  await request('/demo/stop', 'POST');
  await request('/reset', 'POST');
  await sleep(4200);
  assert.equal((await request('/tickets')).length, 0);
  assert.equal((await request('/spots')).filter((spot) => spot.status === 'free').length, 36);
  assert.equal((await request('/demo/status')).running, false);
  console.log('Interrupção e reset aprovados: nenhum passo posterior do roteiro alterou o pátio.');
} finally {
  socket.disconnect();
}
