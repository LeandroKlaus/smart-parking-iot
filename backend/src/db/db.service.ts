import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname, resolve } from 'path';

// SQLite é o banco local do protótipo: estado recuperável, histórico e telemetria.
//
// eventType: reserved | sensor_occupied | sensor_vacant | false_positive |
//            freed | reassigned | waiting
@Injectable()
export class DbService implements OnModuleInit, OnModuleDestroy {
  private db: Database.Database;

  constructor(private config: ConfigService) {}

  onModuleInit() {
    if (this.db) return;
    const file = resolve(this.config.get('DB_FILE', './data/smartparking.db'));
    mkdirSync(dirname(file), { recursive: true });
    this.db = new Database(file);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = FULL');
    this.db.pragma('busy_timeout = 5000');
    // Limpar conteúdo removido nas páginas SQLite; não apaga backups nem cópias externas.
    this.db.pragma('secure_delete = ON');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS parking_events (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        spotId      TEXT NOT NULL,
        sector      TEXT NOT NULL,
        eventType   TEXT NOT NULL,
        ticketId    TEXT,
        durationSec REAL,
        createdAt   TEXT DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_events_spot ON parking_events(spotId);
      CREATE INDEX IF NOT EXISTS idx_events_type ON parking_events(eventType);
      CREATE TABLE IF NOT EXISTS operational_state (id INTEGER PRIMARY KEY CHECK(id=1), mode TEXT NOT NULL, data TEXT NOT NULL, updatedAt TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS spots (id TEXT PRIMARY KEY, status TEXT NOT NULL, ticketId TEXT, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY, placa TEXT NOT NULL, status TEXT NOT NULL, entradaTs INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS waiting_queue (position INTEGER PRIMARY KEY, ticketId TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS hardware_readings (id INTEGER PRIMARY KEY AUTOINCREMENT, deviceId TEXT NOT NULL, spotId TEXT, source TEXT NOT NULL, payload TEXT NOT NULL, receivedAt INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS idx_readings_time ON hardware_readings(receivedAt);
      PRAGMA user_version = 2;
    `);
    console.log(`[DB] SQLite pronto em ${file}`);
  }

  loadState(mode: string): any | undefined {
    const row: any = this.db.prepare('SELECT mode, data FROM operational_state WHERE id=1').get();
    if (!row) return undefined;
    if (row.mode !== mode) throw new Error('Este banco pertence a outro APP_MODE. Use DB_FILE separado para hardware e demo.');
    return JSON.parse(row.data);
  }

  atomic<T>(work: () => T): T { return this.db.transaction(work)(); }

  saveState(mode: string, state: any) {
    this.db.transaction(() => {
      this.db.prepare('INSERT INTO operational_state VALUES (1,?,?,?) ON CONFLICT(id) DO UPDATE SET mode=excluded.mode,data=excluded.data,updatedAt=excluded.updatedAt')
        .run(mode, JSON.stringify(state), new Date().toISOString());
      this.db.exec('DELETE FROM spots; DELETE FROM tickets; DELETE FROM waiting_queue;');
      const spot = this.db.prepare('INSERT INTO spots VALUES (?,?,?,?)');
      for (const s of state.spots) spot.run(s.id, s.status, s.ticketId ?? null, JSON.stringify(s));
      const ticket = this.db.prepare('INSERT INTO tickets VALUES (?,?,?,?,?)');
      for (const t of state.tickets) ticket.run(t.ticket, t.placa, t.status, t.entradaTs, JSON.stringify(t));
      const queue = this.db.prepare('INSERT INTO waiting_queue VALUES (?,?)');
      state.waiting.forEach((id: string, i: number) => queue.run(i, id));
    })();
  }

  recordReading(deviceId: string, spotId: string | null, source: string, payload: unknown) {
    this.db.prepare('INSERT INTO hardware_readings(deviceId,spotId,source,payload,receivedAt) VALUES (?,?,?,?,?)')
      .run(deviceId, spotId, source, JSON.stringify(payload), Date.now());
    // Limite de armazenamento da telemetria bruta; histórico operacional preservado.
    this.db.prepare('DELETE FROM hardware_readings WHERE id <= (SELECT MAX(id)-10000 FROM hardware_readings)').run();
  }

  // Retenção de placas: apaga as leituras de placa (LPR) anteriores ao instante informado.
  purgeLprReadings(beforeMs: number): number {
    return this.db.prepare(`DELETE FROM hardware_readings WHERE source = 'lpr' AND receivedAt <= ?`).run(beforeMs).changes;
  }

  recentReadings(limit = 100) {
    return this.db.prepare('SELECT * FROM hardware_readings ORDER BY id DESC LIMIT ?').all(limit);
  }

  recentEvents(limit = 100) {
    return this.db.prepare('SELECT * FROM parking_events ORDER BY id DESC LIMIT ?').all(limit);
  }

  async backup() {
    const folder = resolve(this.config.get('BACKUP_DIR', './data/backups'));
    mkdirSync(folder, { recursive: true });
    const file = resolve(folder, `smartparking-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
    await this.db.backup(file);
    return { arquivo: file, criadoEm: new Date().toISOString() };
  }

  onModuleDestroy() {
    this.db?.close();
  }

  insertEvent(e: { spotId: string; sector: string; eventType: string; ticketId?: string; durationSec?: number }) {
    this.db.prepare(
      `INSERT INTO parking_events (spotId, sector, eventType, ticketId, durationSec) VALUES (?, ?, ?, ?, ?)`,
    ).run(e.spotId, e.sector, e.eventType, e.ticketId || null, e.durationSec ?? null);
  }

  // tempo medio de permanencia, olhando so os ultimos 500 pra nao pesar
  avgDuration(): number {
    const row: any = this.db.prepare(
      `SELECT AVG(durationSec) as avg FROM (SELECT durationSec FROM parking_events WHERE eventType = 'sensor_vacant' AND durationSec IS NOT NULL ORDER BY id DESC LIMIT 500)`,
    ).get();
    return row?.avg || 0;
  }

  // quantos eventos de um tipo ja rolaram (tickets = 'reserved', realocacoes = 'reassigned'...)
  countByType(eventType: string): number {
    const row: any = this.db.prepare(`SELECT COUNT(*) as c FROM parking_events WHERE eventType = ?`).get(eventType);
    return row?.c || 0;
  }
}
