// Retenção de placas: descarte após o prazo, tickets ativos preservados, recuperação após reinício.
// Usa SQLite/API/MQTT temporários e o modo de simulação (APP_MODE=demo), sem hardware.
// Uso: TEST_RUNTIME_ROOT=<pasta do projeto> node testes/verificar-retencao-placas.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = process.env.TEST_RUNTIME_ROOT;
assert(root, 'Informe TEST_RUNTIME_ROOT com a pasta do projeto (com o backend compilado).');
const require = createRequire(path.join(root, 'backend/package.json'));
const Database = require('better-sqlite3');
const folder = mkdtempSync(path.join(tmpdir(), 'SP-retencao-test-'));
const dbFile = path.join(folder, 'teste.db');
const api = 'http://127.0.0.1:3300/api';
const RETENCAO_S = 3;
let server, log = '', checks = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function check(value, expected, message) { assert.deepEqual(value, expected, message); checks++; }
function ok(cond, message) { assert.ok(cond, message); checks++; }
async function until(fn, label, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (await fn()) return; } catch {} await sleep(50); }
  throw Error('Tempo esgotado: ' + label + '\n' + log.slice(-1800));
}
async function request(route, body) {
  const r = await fetch(api + route, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', 'x-hardware-key': 'hardware-isolado' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, data: await r.json() };
}
const view = async t => (await request('/app/' + t.ticket)).data;
const lpr = (placa, local = 'entrada') => request('/lpr', { placa, local });
function query(sql, ...args) {
  const db = new Database(dbFile, { readonly: true, fileMustExist: true });
  try { return db.prepare(sql).all(...args); } finally { db.close(); }
}
async function start() {
  server = spawn(process.execPath, [path.join(root, 'backend/dist/main.js')], {
    cwd: path.join(root, 'backend'), windowsHide: true,
    env: { ...process.env, PORT: '3300', MQTT_PORT: '2883', APP_MODE: 'demo',
      MQTT_USERNAME: 'teste', MQTT_PASSWORD: 'senha-isolada', HARDWARE_API_KEY: 'hardware-isolado', OPERATOR_KEY: 'operador-isolado',
      DB_FILE: dbFile, BACKUP_DIR: path.join(folder, 'backups'),
      RESERVATION_SECONDS: '2', OCCUPANCY_CONFIRM_SECONDS: '1', DEBOUNCE_SECONDS: '1', SENSOR_TIMEOUT_SECONDS: '2',
      PLATE_RETENTION_SECONDS: String(RETENCAO_S), PLATE_PURGE_INTERVAL_SECONDS: '1' },
  });
  server.stdout.on('data', b => log += b); server.stderr.on('data', b => log += b);
  server.on('error', e => log += String(e));
  await until(async () => { if (server.exitCode !== null) throw Error(log); return (await request('/config')).status === 200; }, 'inicio', 60000);
  console.log('Backend isolado iniciado (retenção de placas = ' + RETENCAO_S + ' s).');
}
async function stop() {
  if (server && server.exitCode === null) { const done = once(server, 'exit'); server.kill(); await done; }
  await sleep(200);
}

try {
  await start();

  // --- cenário 1: ticket que vai estacionar (ativo) e ticket que vai expirar
  const ativo = (await lpr('CCC3C33')).data;
  const efemero = (await lpr('AAA1A11')).data;
  ok(ativo.ticket && efemero.ticket, 'dois tickets emitidos');
  check([ativo.placa, efemero.placa], ['CCC3C33', 'AAA1A11'], 'placas gravadas no ticket');
  const park = await request('/sensor/' + ativo.vaga, { status: 'occupied', placa: 'CCC3C33' });
  check(park.status, 201, 'sensor simulado aceito');
  await until(async () => (await view(ativo)).status === 'estacionado', 'ticket ativo estaciona');

  check(query(`SELECT COUNT(*) c FROM hardware_readings WHERE source='lpr' AND payload LIKE '%AAA1A11%'`)[0].c, 1, 'leitura LPR registrada antes do prazo');
  check(query(`SELECT placa FROM tickets WHERE id=?`, efemero.ticket)[0].placa, 'AAA1A11', 'placa gravada na tabela tickets');

  // --- cenário 2: expira, mas a placa ainda é mantida dentro do prazo de retenção
  await until(async () => (await view(efemero)).status === 'expirado', 'ticket expira');
  check((await view(efemero)).placa, 'AAA1A11', 'placa mantida logo após a expiração (dentro do prazo)');

  // --- cenário 3: passado o prazo, a placa do ticket encerrado é descartada
  await until(async () => (await view(efemero)).placa === 'REMOVIDA', 'descarte da placa do ticket expirado');
  check((await view(efemero)).placa, 'REMOVIDA', 'placa descartada no ticket expirado');
  check((await view(efemero)).status, 'expirado', 'status do ticket preservado');
  check(query(`SELECT placa FROM tickets WHERE id=?`, efemero.ticket)[0].placa, 'REMOVIDA', 'tabela tickets sem a placa');
  const dadosTicket = query(`SELECT data FROM tickets WHERE id=?`, efemero.ticket)[0].data;
  ok(!dadosTicket.includes('AAA1A11'), 'JSON do ticket sem a placa');
  const estado = query(`SELECT data FROM operational_state WHERE id=1`)[0].data;
  ok(!estado.includes('AAA1A11'), 'estado de recuperação (inclui vouchers e cache) sem a placa descartada');
  check(query(`SELECT COUNT(*) c FROM hardware_readings WHERE source='lpr' AND payload LIKE '%AAA1A11%'`)[0].c, 0, 'leituras LPR antigas apagadas');
  check(query(`SELECT COUNT(*) c FROM parking_events WHERE ticketId=?`, efemero.ticket)[0].c > 0, true, 'histórico de eventos (sem placa) preservado');

  // --- o arquivo do banco (após checkpoint do WAL) também não guarda mais a placa descartada
  const dbw = new Database(dbFile);
  dbw.pragma('wal_checkpoint(TRUNCATE)');
  dbw.close();
  ok(!readFileSync(dbFile).toString('latin1').includes('AAA1A11'), 'arquivo .db sem vestígio da placa descartada (secure_delete)');

  // --- cenário 4: ticket ativo não é alterado
  const v = await view(ativo);
  check([v.status, v.placa], ['estacionado', 'CCC3C33'], 'ticket estacionado mantém a placa');
  ok(estado.includes('CCC3C33'), 'estado de recuperação mantém a placa do ticket ativo');

  // --- cenário 5: a mesma placa pode gerar um novo ticket depois do descarte
  const novo = (await lpr('AAA1A11')).data;
  ok(novo.ticket && novo.ticket !== efemero.ticket, 'nova emissão para a placa já descartada');
  check(novo.placa, 'AAA1A11', 'novo ticket com a placa informada');

  // --- cenário 6: o descarte sobrevive ao reinício do servidor
  await stop();
  await start();
  check((await view(efemero)).placa, 'REMOVIDA', 'após reinício, placa continua descartada');
  check((await view(ativo)).placa, 'CCC3C33', 'após reinício, ticket ativo mantém a placa');

  console.log(`\nRetenção de placas: ${checks} asserções aprovadas.`);
} catch (e) {
  console.error('FALHOU:', e.message);
  process.exitCode = 1;
} finally {
  await stop();
}
