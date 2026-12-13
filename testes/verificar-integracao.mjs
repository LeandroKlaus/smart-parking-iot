import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const front = createRequire(new URL('../frontend/package.json', import.meta.url));
const back = createRequire(new URL('../backend/package.json', import.meta.url));
const { io } = front('socket.io-client');
const mqtt = back('mqtt');
const api = process.env.TEST_API || 'http://localhost:3100';
const broker = process.env.TEST_MQTT || 'mqtt://localhost:1983';
const settle = Number(process.env.TEST_SETTLE_MS || 1300);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const result = { date: new Date().toISOString(), api, broker, settleMs: settle, scenarios: [], scenarioResults: [], assertions: 0 };
const check = (actual, expected, message) => { assert.deepEqual(actual, expected, message); result.assertions++; };
async function req(path, body, expected = 200) {
  const response = await fetch(`${api}/api${path}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  check(response.status, expected, path);
  return response.json();
}
const reset = () => req('/reset', {}, 201);
const ticket = (placa) => req('/lpr', { placa, local: 'entrada' }, 201);
const sensor = (spot, status, placa) => req(`/sensor/${spot}`, { status, ...(placa ? { placa } : {}) }, 201);
const read = (spot, placa) => req('/lpr', { local: spot, placa }, 201);
const view = (t) => req('/app/' + t.ticket);
const spot = async (id) => (await req('/spots')).find((s) => s.id === id);
async function scenario(name, action) {
  const before = result.assertions;
  await reset(); await action();
  result.scenarios.push(name);
  result.scenarioResults.push({ name, assertions: result.assertions - before, includesInitialReset: true });
  console.log('OK: ' + name);
}
const socket = io(api, { transports: ['websocket'], reconnection: false });
const messages = [];
socket.on('ticket-update', (value) => messages.push(value));
await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); });
const client = mqtt.connect(broker, { reconnectPeriod: 0 });
await new Promise((resolve, reject) => { client.once('connect', resolve); client.once('error', reject); });
const publish = (id, payload) => new Promise((resolve, reject) => client.publish(`parking/A/${id}`, typeof payload === 'string' ? payload : JSON.stringify(payload), { qos: 1 }, (e) => e ? reject(e) : resolve()));
try {
  await scenario('Alocação ordinal e idempotência da placa', async () => {
    const a = await ticket('ABC1D23'), b = await ticket('DEF2G34');
    check(a.vaga, 'A-01'); check(b.vaga, 'A-02');
    check((await ticket('abc-1d23')).ticket, a.ticket);
    check((await req('/tickets')).length, 2);
  });
  await scenario('Validação HTTP sem criar eventos inválidos', async () => {
    await req('/lpr', { placa: 'INVALIDA', local: 'entrada' }, 400);
    await req('/lpr', { placa: 'ABC1D23', local: 'Z-99' }, 404);
    await req('/sensor/A-01', { status: 'invalid' }, 400);
    check((await req('/tickets')).length, 0); check((await spot('A-01')).status, 'free');
  });
  await scenario('Reserva preservada e falso positivo', async () => {
    const a = await ticket('ABC1D23');
    await sensor(a.vaga, 'vacant'); check((await spot(a.vaga)).status, 'reserved');
    const before = await req('/relatorios/ocupacao');
    await sensor(a.vaga, 'occupied'); check((await spot(a.vaga)).status, 'confirming');
    await sensor(a.vaga, 'vacant'); await sleep(settle);
    check((await spot(a.vaga)).status, 'reserved');
    check((await req('/relatorios/ocupacao')).falsosPositivos, before.falsosPositivos + 1);
  });
  await scenario('Placa anterior ao sensor e realocação por Socket.IO', async () => {
    const a = await ticket('ABC1D23'), b = await ticket('DEF2G34');
    messages.length = 0; socket.emit('watch-ticket', b.ticket); await sleep(100);
    check(messages.at(-1)?.ticket, b.ticket);
    await read(b.vaga, a.placa); check((await spot(b.vaga)).status, 'reserved');
    await publish(b.vaga, { status: 'occupied' }); await sleep(settle);
    check((await view(a)).vaga, b.vaga); check((await view(b)).vaga, a.vaga);
    assert.ok(messages.some((e) => e.ticket === b.ticket && e.vaga === a.vaga)); result.assertions++;
    check(messages.every((e) => e.ticket === b.ticket), true, 'Canal ticket-update');
    socket.emit('unwatch-ticket', b.ticket);
  });
  await scenario('Placa durante a confirmação', async () => {
    const a = await ticket('ABC1D23'), b = await ticket('DEF2G34');
    await sensor(b.vaga, 'occupied'); await read(b.vaga, a.placa); await sleep(settle);
    check((await view(a)).vaga, b.vaga); check((await view(b)).vaga, a.vaga);
  });
  await scenario('Placa posterior à ocupação e reavaliação', async () => {
    const a = await ticket('ABC1D23'), b = await ticket('DEF2G34');
    await sensor(b.vaga, 'occupied'); await sleep(settle);
    check((await view(b)).status, 'estacionado');
    check((await read(b.vaga, a.placa)).aplicado, 'reavaliacao');
    check((await view(b)).vaga, a.vaga); check((await view(a)).vaga, b.vaga);
  });
  await scenario('Saída, cooldown e reoferta', async () => {
    const a = await ticket('ABC1D23');
    await sensor(a.vaga, 'occupied'); await sleep(settle);
    check((await view(a)).status, 'estacionado');
    await sensor(a.vaga, 'vacant'); check((await view(a)).status, 'saiu');
    check((await spot(a.vaga)).status, 'cooldown'); await sleep(settle);
    check((await spot(a.vaga)).status, 'free');
  });
  await scenario('Lotação e atendimento FIFO após liberação', async () => {
    const tickets = [];
    for (let i = 0; i < 36; i++) tickets.push(await ticket(`TST${String(i).padStart(4, '0')}`));
    check((await ticket('LOT9A99')).erro, 'lotado');
    // Estados simultâneos representam presença ainda indicada na origem durante
    // a identificação em outra vaga; não são um ensaio de movimentação física.
    await sensor('A-01', 'occupied'); await sleep(settle);
    await sensor('A-02', 'occupied', tickets[0].placa); await sleep(settle);
    check((await view(tickets[1])).status, 'aguardando');
    check((await req('/relatorios/ocupacao')).aguardandoVaga, 1);
    await sensor('A-03', 'occupied'); await sleep(settle);
    await sensor('A-03', 'vacant'); await sleep(settle);
    check((await view(tickets[1])).vaga, 'A-03'); check((await view(tickets[1])).status, 'reservado');
    check((await req('/relatorios/ocupacao')).aguardandoVaga, 0);
  });
  await scenario('MQTT externo, payload inválido e identidade no payload', async () => {
    const a = await ticket('ABC1D23');
    await publish(a.vaga, '{broken'); await publish(a.vaga, { status: 'invalid' }); await sleep(100);
    check((await spot(a.vaga)).status, 'reserved');
    await publish(a.vaga, { status: 'occupied', placa: a.placa }); await sleep(settle);
    check((await view(a)).status, 'estacionado');
    await publish(a.vaga, { status: 'vacant' }); await sleep(settle);
    check((await view(a)).status, 'saiu'); check((await spot(a.vaga)).status, 'free');
  });
  const beforeCleanup = result.assertions;
  await reset();
  result.cleanupAssertions = result.assertions - beforeCleanup;
  console.log(JSON.stringify(result, null, 2));
} finally { socket.disconnect(); client.end(true); }
