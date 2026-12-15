import { BadRequestException, forwardRef, Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DbService } from '../db/db.service';
import { buildSpots, SECTORS } from '../config/spots.config';
import {
  DriverView, LogLine, ReassignEvent, Spot, SpotStatus,
  TicketEvent, TicketStatus, TicketSummary, Voucher,
} from '../types';
import { ParkingGateway } from './parking.gateway';
import { hardwareMode, physicalSpots } from '../config/runtime.config';
import { randomBytes, timingSafeEqual } from 'crypto';

// guarda os dados de cada ticket = a "sessao" do carro enquanto ele ta no patio
interface TicketRecord {
  ticket: string;
  placa: string;
  originalSpot: string;   // a vaga que saiu impressa na cancela
  assignedSpot?: string;  // a vaga que ele deve usar AGORA (muda quando e realocado)
  actualSpot?: string;    // onde ele estacionou de verdade
  entradaTs: number;
  saidaTs?: number;
  reservationExpiresAt?: number;
  firstParkedAt?: number;
  closedAt?: number;
  accessToken: string;
  status: TicketStatus;
  realocacoes: number;    // quantas vezes a vaga dele mudou
  eventos: TicketEvent[]; // linha do tempo que aparece no app (mais recente primeiro)
}

// enquanto a vaga esta 'confirming' a gente guarda de onde ela veio (pra voltar
// se for falso positivo) e a placa que a camera leu
interface PendingConfirm {
  prev: SpotStatus;
  placa?: string;
  timer?: NodeJS.Timeout;
}

// quanto tempo a placa lida pela camera de uma vaga "vale" enquanto o sensor
// nao dispara (o carro passa pela camera e leva uns segundos pra parar)
const PLATE_TTL_MS = 30_000;

// Retenção de placas (LGPD): depois que o ticket é encerrado (saída ou expiração) e passa o prazo
// PLATE_RETENTION_SECONDS (padrão 24 h), a placa é trocada por este texto.
const PLATE_REMOVED = 'REMOVIDA';

// coracao do sistema: segura o estado das vagas na memoria, acha a vaga mais
// perto, cuida da confirmacao de ocupacao (10s) e do debounce de vacancia, e
// cuida da parte de placa (LPR): se alguem parou na vaga reservada de outro,
// o dono da reserva e realocado em tempo real e o app dos dois e atualizado.
@Injectable()
export class ParkingService implements OnModuleInit, OnModuleDestroy {
  readonly isHardware: boolean;
  private healthTimer?: NodeJS.Timeout;
  private purgeTimer?: NodeJS.Timeout;
  private plateRetentionMs: number;
  private plateSweepMs: number;
  private devices = new Map<string, { deviceId: string; lastSeen: number; online: boolean; valid: boolean; distanceCm?: number; rssi?: number; uptimeMs?: number; seq?: number; thresholdCm?: number; error?: string; status?: string }>();
  private cameras = new Map<string, { lastSeen: number; online: boolean; error?: string }>();
  private spots = new Map<string, Spot>();
  private cooldownTimers = new Map<string, NodeJS.Timeout>();
  private pending = new Map<string, PendingConfirm>();
  private ticketSeq = 0;
  private debounceMs: number;
  private confirmMs: number;
  private reservationMs: number;
  private expiring = false;
  private recentVouchers: Voucher[] = []; // os ultimos tickets, pra impressora do painel
  private recentLogs: LogLine[] = [];
  private tickets = new Map<string, TicketRecord>(); // todos os tickets, pelo codigo
  private plateIndex = new Map<string, string>();    // atalho placa -> ticket
  private waiting: string[] = [];                    // tickets sem vaga, na ordem em que perderam
  private lastPlate = new Map<string, { placa: string; ts: number }>(); // ultima placa que a camera viu em cada vaga
  private reassignListeners: ((ev: ReassignEvent) => void)[] = [];

  constructor(
    private config: ConfigService,
    private db: DbService,
    @Inject(forwardRef(() => ParkingGateway)) private gateway: ParkingGateway,
  ) {
    this.isHardware = hardwareMode(config);
    this.debounceMs = parseInt(this.config.get('DEBOUNCE_SECONDS', '120'), 10) * 1000;
    this.confirmMs = parseInt(this.config.get('OCCUPANCY_CONFIRM_SECONDS', '10'), 10) * 1000;
    this.reservationMs = Number(this.config.get('RESERVATION_SECONDS', '120')) * 1000;
    if (!Number.isFinite(this.reservationMs) || this.reservationMs < 1000) throw new Error('RESERVATION_SECONDS invalido.');
    this.plateRetentionMs = Number(this.config.get('PLATE_RETENTION_SECONDS', '86400')) * 1000;
    this.plateSweepMs = Number(this.config.get('PLATE_PURGE_INTERVAL_SECONDS', '3600')) * 1000;
    if (![this.plateRetentionMs, this.plateSweepMs].every(x => Number.isFinite(x) && x >= 1000)) throw new Error('PLATE_RETENTION_SECONDS / PLATE_PURGE_INTERVAL_SECONDS invalidos.');
    if (![this.debounceMs, this.confirmMs].every(x => Number.isFinite(x) && x >= 100)) throw new Error('Temporizadores inválidos.');
    if (!['hardware', 'demo'].includes(this.config.get('APP_MODE', 'hardware'))) throw new Error('APP_MODE deve ser hardware ou demo.');
  }

  get confirmSeconds(): number { return this.confirmMs / 1000; }

  onModuleInit() {
    this.db.onModuleInit();
    const ids = physicalSpots(this.config);
    for (const s of buildSpots().filter(s => !this.isHardware || ids.includes(s.id))) this.spots.set(s.id, s);
    const state = this.db.loadState(this.isHardware ? 'hardware' : 'demo');
    if (state) {
      if (state.spots.map(s => s.id).sort().join() !== [...this.spots.keys()].sort().join()) throw new Error('Mapa de vagas diferente do banco salvo. Use outro DB_FILE para mudar o mapa.');
      for (const s of state.spots) this.spots.set(s.id, s);
      for (const t of state.tickets) {
        t.accessToken ||= randomBytes(24).toString('hex');
        t.closedAt ??= t.saidaTs;
        if (t.status === 'estacionado') t.firstParkedAt ??= t.eventos.find(e => e.tipo === 'estacionado')?.ts ?? t.entradaTs;
        if (!t.firstParkedAt && !['saiu', 'expirado'].includes(t.status)) t.reservationExpiresAt ??= t.entradaTs + this.reservationMs;
        this.tickets.set(t.ticket, t);
        if (!['saiu', 'expirado'].includes(t.status)) this.plateIndex.set(t.placa, t.ticket);
      }
      this.ticketSeq = state.ticketSeq;
      this.waiting = state.waiting;
      this.recentVouchers = state.recentVouchers;
      this.lastPlate = new Map(state.lastPlate ?? []);
      for (const [id, p] of state.pending ?? []) this.pending.set(id, { prev: p.prev, placa: p.placa });
      // No modo físico, nenhuma contagem continua sem nova leitura ao vivo.
      for (const s of this.spots.values()) {
        if (s.status === 'confirming') {
          s.confirmEndsAt = undefined;
          if (!this.isHardware) this.resumeConfirm(s);
        }
        if (s.status === 'cooldown') {
          s.cooldownEndsAt = undefined;
          if (!this.isHardware) this.startCooldown(s);
        }
      }
    }
    this.expireReservations();
    this.purgeExpiredPlates();
    this.checkpoint();
    this.healthTimer = setInterval(() => this.refreshHealth(), 1000);
    this.purgeTimer = setInterval(() => this.purgeExpiredPlates(), this.plateSweepMs);
    this.log('BACKEND', `Estado carregado: ${this.spots.size} vagas | confirmacao de ocupacao = ${this.confirmMs / 1000}s | debounce de vacancia = ${this.debounceMs / 1000}s`);
  }

  getSnapshot(): Spot[] {
    return [...this.spots.values()].sort((a, b) => a.dist - b.dist).map(s => ({ ...s,
      available: s.status === 'free' && this.sensorReady(s.id),
      sensorOnline: !this.isHardware || this.sensorReady(s.id),
      sensorError: this.isHardware ? this.devices.get(s.id)?.error : undefined,
    }));
  }

  private sensorReady(id: string): boolean {
    if (!this.isHardware) return true;
    const d = this.devices.get(id);
    const ttl = Number(this.config.get('SENSOR_TIMEOUT_SECONDS', '45')) * 1000;
    return !!d?.online && d.valid && Date.now() - d.lastSeen < ttl;
  }

  private checkpoint() {
    this.db.saveState(this.isHardware ? 'hardware' : 'demo', {
      spots: [...this.spots.values()], tickets: [...this.tickets.values()], ticketSeq: this.ticketSeq,
      waiting: this.waiting, recentVouchers: this.recentVouchers,
      pending: [...this.pending].map(([id, p]) => [id, { prev: p.prev, placa: p.placa }]),
      lastPlate: [...this.lastPlate],
    });
  }

  private resumeConfirm(s: Spot) {
    const p = this.pending.get(s.id);
    if (!p || p.timer) return;
    s.confirmEndsAt = Date.now() + this.confirmMs;
    p.timer = setTimeout(() => this.confirmOccupied(s), this.confirmMs);
  }

  private refreshHealth() {
    this.expireReservations();
    let changed = false;
    for (const [id, d] of this.devices) {
      if (d.online && Date.now() - d.lastSeen >= Number(this.config.get('SENSOR_TIMEOUT_SECONDS', '45')) * 1000) {
        d.online = false;
        d.error ||= 'Sem mensagem recente do sensor';
        this.pauseSpot(id); changed = true;
      }
    }
    for (const d of this.cameras.values()) {
      if (d.online && Date.now() - d.lastSeen > 45000) { d.online = false; d.error = 'Sem comunicação da câmera'; changed = true; }
    }
    if (changed) this.emitState();
  }

  private pauseSpot(id: string) {
    const s = this.spots.get(id);
    const p = this.pending.get(id);
    if (p?.timer) { clearTimeout(p.timer); p.timer = undefined; }
    if (s) { s.confirmEndsAt = undefined; this.cancelCooldown(s); }
  }

  async receiveHardware(spotId: string, payload: any) {
    this.expireReservations();
    const s = this.spots.get(spotId);
    if (!s) return;
    this.db.recordReading(payload.deviceId ?? `esp32-${spotId}`, spotId, 'mqtt', payload);
    const valid = ['occupied', 'vacant'].includes(payload.status) && payload.valid !== false;
    this.log('MQTT', `${spotId}: ${payload.status} | distancia: ${valid && Number.isFinite(payload.distanceCm) ? payload.distanceCm.toFixed(1) + ' cm' : 'sem leitura valida'} | ${payload.deviceId ?? `esp32-${spotId}`}`, !valid);
    this.devices.set(spotId, { deviceId: payload.deviceId ?? `esp32-${spotId}`, lastSeen: Date.now(),
      online: payload.status !== 'offline', valid, distanceCm: payload.distanceCm,
      rssi: Number.isFinite(payload.rssi) ? payload.rssi : undefined,
      uptimeMs: Number.isFinite(payload.uptimeMs) ? payload.uptimeMs : undefined,
      seq: Number.isFinite(payload.seq) ? payload.seq : undefined,
      thresholdCm: Number.isFinite(payload.thresholdCm) ? payload.thresholdCm : undefined,
      status: payload.status, error: valid ? undefined : String(payload.error ?? 'Leitura inválida ou dispositivo desconectado') });
    if (!valid) this.pauseSpot(spotId);
    else {
      if (s.status === 'confirming' && payload.status === 'occupied') this.resumeConfirm(s);
      if (s.status === 'cooldown' && payload.status === 'vacant' && !this.cooldownTimers.has(s.id)) this.startCooldown(s);
      await this.handleSensor(spotId, payload.status, payload.placa);
      if (s.status === 'free' && payload.status === 'vacant') this.serveWaiting(s);
    }
    this.emitState();
  }

  cameraHeartbeat(local: string, online: boolean, error?: string) {
    this.cameras.set(local, { online, lastSeen: Date.now(), error });
    this.gateway?.server?.to('operators').emit('hardware', this.hardwareStatus());
    return { ok: true };
  }

  recordPlate(local: string, placa: string) {
    this.db.recordReading(`camera-${local}`, local === 'entrada' ? null : local, 'lpr', { placa, local });
    this.cameraHeartbeat(local, true);
  }

  hardwareStatus() {
    return { mode: this.isHardware ? 'hardware' : 'demo', database: 'SQLite',
      occupancyConfirmSeconds: this.confirmMs / 1000, vacancyConfirmSeconds: this.debounceMs / 1000, reservationSeconds: this.reservationMs / 1000,
      sensors: [...this.spots.keys()].map(spotId => ({ spotId, ...this.devices.get(spotId), ready: this.sensorReady(spotId) })),
      cameras: ['entrada', ...this.spots.keys()].map(local => ({ local, ...this.cameras.get(local), online: this.cameras.get(local)?.online ?? false })),
    };
  }

  onModuleDestroy() {
    clearInterval(this.healthTimer);
    clearInterval(this.purgeTimer);
    for (const t of this.cooldownTimers.values()) clearTimeout(t);
    for (const p of this.pending.values()) clearTimeout(p.timer);
    this.checkpoint();
  }

  // pega uma vaga so (a simulacao usa pra conferir o estado antes de mexer)
  getSpot(id: string): Spot | undefined {
    return this.spots.get(id);
  }

  // os tickets recentes pra alimentar a impressora la no painel
  getRecentVouchers(): Voucher[] {
    return this.recentVouchers;
  }

  getRecentLogs(): LogLine[] { return this.recentLogs; }

  // quem quiser saber quando um ticket ganha vaga nova (a simulacao usa pra
  // mandar o carro virtual pra vaga certa)
  onReassign(cb: (ev: ReassignEvent) => void) {
    this.reassignListeners.push(cb);
  }

  private emitState() { this.checkpoint(); this.gateway?.emitState(this.getSnapshot()); this.gateway?.server?.to('operators').emit('hardware', this.hardwareStatus()); }
  private log(src: LogLine['src'], msg: string, warn = false) {
    const line = { ts: Date.now(), src, msg, warn };
    this.recentLogs = [line, ...this.recentLogs].slice(0, 160);
    this.gateway?.emitLog(line);
  }

  private setStatus(s: Spot, status: SpotStatus) { s.status = status; s.since = Date.now(); }

  // inventa uma placa no padrao Mercosul, tipo ABC1D23
  private genPlaca(): string {
    const L = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));
    const D = () => String.fromCharCode(48 + Math.floor(Math.random() * 10));
    return `${L()}${L()}${L()}${D()}${L()}${D()}${D()}`;
  }

  // placa que veio da camera (LPR): limpa e confere se e Mercosul mesmo
  private normalizePlaca(p?: string): string | undefined {
    if (!p) return undefined;
    const v = p.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(v) ? v : undefined;
  }

  private ticketByPlate(placa?: string): TicketRecord | undefined {
    if (!placa) return undefined;
    const id = this.plateIndex.get(placa);
    const tk = id ? this.tickets.get(id) : undefined;
    return tk && !['saiu', 'expirado'].includes(tk.status) ? tk : undefined;
  }

  validateDriverAccess(ticket: string, token: string): boolean {
    const saved = this.tickets.get(ticket)?.accessToken;
    return !!saved && typeof token === 'string' && /^[a-f0-9]{48}$/.test(token) && timingSafeEqual(Buffer.from(saved), Buffer.from(token));
  }

  getTicketAccess(ticket: string) {
    this.expireReservations();
    const tk = this.tickets.get(ticket);
    if (!tk) return null;
    return { token: tk.accessToken, ...this.buildDriverView(tk) };
  }

  private confirmingArrival(tk: TicketRecord): Spot | undefined {
    return [...this.spots.values()].find(s => {
      const p = this.pending.get(s.id);
      return s.status === 'confirming' && !!s.confirmEndsAt && !!tk.reservationExpiresAt &&
        s.since <= tk.reservationExpiresAt && s.confirmEndsAt <= tk.reservationExpiresAt + this.confirmMs &&
        this.sensorReady(s.id) && (p?.placa === tk.placa || (!p?.placa && s.ticketId === tk.ticket));
    });
  }

  private expireReservations() {
    if (this.expiring) return;
    this.expiring = true;
    try {
      this.db.atomic(() => {
        for (const tk of this.tickets.values()) {
          if (!tk.firstParkedAt && !['saiu', 'expirado'].includes(tk.status) &&
              tk.reservationExpiresAt && Date.now() >= tk.reservationExpiresAt && !this.confirmingArrival(tk)) {
            this.expireTicket(tk);
          }
        }
      });
    } finally { this.expiring = false; }
  }

  // Retenção de placas: descarta a placa de tickets encerrados há mais de PLATE_RETENTION_SECONDS
  // (ticket, vouchers recentes e cache de leitura) e apaga as leituras LPR antigas do banco.
  // Tickets ativos (reservado, estacionado, aguardando) nunca são alterados.
  private purgeExpiredPlates() {
    const limit = Date.now() - this.plateRetentionMs;
    const removed = new Set<string>();
    for (const tk of this.tickets.values()) {
      if (['saiu', 'expirado'].includes(tk.status) && tk.closedAt !== undefined && tk.closedAt <= limit && tk.placa !== PLATE_REMOVED) {
        tk.placa = PLATE_REMOVED;
        removed.add(tk.ticket);
      }
    }
    let vouchersChanged = false;
    for (const v of this.recentVouchers) {
      if (removed.has(v.ticket)) { v.placa = PLATE_REMOVED; vouchersChanged = true; }
    }
    for (const [spotId, p] of this.lastPlate) if (p.ts <= limit) this.lastPlate.delete(spotId);
    const readings = this.db.purgeLprReadings(limit);
    if (removed.size || readings) {
      this.checkpoint();
      if (vouchersChanged) this.gateway?.emitTickets(this.recentVouchers);
      this.log('BACKEND', `Retencao de placas: ${removed.size} ticket(s) e ${readings} leitura(s) LPR descartados (prazo ${this.plateRetentionMs / 1000}s).`);
    }
  }

  private expireTicket(tk: TicketRecord) {
    if (['saiu', 'expirado'].includes(tk.status) || tk.firstParkedAt) return;
    const oldSpot = tk.assignedSpot;
    tk.status = 'expirado';
    tk.closedAt = tk.reservationExpiresAt ?? Date.now();
    tk.assignedSpot = undefined; tk.actualSpot = undefined;
    this.leaveWaiting(tk);
    if (this.plateIndex.get(tk.placa) === tk.ticket) this.plateIndex.delete(tk.placa);
    this.addEvent(tk, 'expirado', 'Ticket expirado: prazo para estacionar encerrado. Reserva cancelada.', oldSpot);
    this.db.insertEvent({ spotId: oldSpot ?? tk.originalSpot, sector: (oldSpot ?? tk.originalSpot).split('-')[0],
      eventType: 'reservation_expired', ticketId: tk.ticket, durationSec: (tk.closedAt - tk.entradaTs) / 1000 });
    for (const s of this.spots.values()) {
      if (s.ticketId !== tk.ticket) continue;
      s.ticketId = undefined;
      if (s.status === 'reserved') this.releaseSpot(s);
      else if (s.status === 'confirming') {
        const p = this.pending.get(s.id);
        if (p?.prev === 'reserved') p.prev = 'free';
      }
    }
    this.emitDriver(tk);
    this.log('BACKEND', `Ticket ${tk.ticket}: prazo de chegada encerrado; reserva cancelada.`, true);
    this.emitState();
  }

  private addEvent(tk: TicketRecord, tipo: TicketEvent['tipo'], msg: string, vaga?: string) {
    tk.eventos.unshift({ ts: Date.now(), tipo, msg, vaga });
    if (tk.eventos.length > 30) tk.eventos.length = 30;
  }

  // empurra a visao atualizada pro app do motorista desse ticket
  private emitDriver(tk: TicketRecord) {
    this.gateway?.emitTicketUpdate(this.buildDriverView(tk));
  }

  private notifyReassign(ev: ReassignEvent) {
    this.gateway?.emitReassign(ev);
    for (const cb of this.reassignListeners) {
      try { cb(ev); } catch { /* listener quebrado nao pode derrubar a regra */ }
    }
  }

  // -------------------------------------------------------------------------
  // Leitura do sensor. 'occupied' nao vira ocupacao na hora: a vaga entra em
  // 'confirming' e so depois de OCCUPANCY_CONFIRM_SECONDS vira 'occupied'.
  // Se vier 'vacant' antes disso, foi manobra/passagem e a leitura e descartada.
  // -------------------------------------------------------------------------
  async handleSensor(spotId: string, status: 'occupied' | 'vacant', placa?: string): Promise<void> {
    this.db.atomic(() => this.applySensor(spotId, status, placa));
  }

  private applySensor(spotId: string, status: 'occupied' | 'vacant', placa?: string): void {
    this.expireReservations();
    const s = this.spots.get(spotId);
    if (!s || (status !== 'occupied' && status !== 'vacant')) return;
    if (status === 'occupied') this.onPresence(s, this.normalizePlaca(placa) ?? placa);
    else this.onVacant(s);
  }

  private onPresence(s: Spot, placa?: string) {
    if (s.status === 'occupied') return; // ja sabemos; leitura repetida do sensor
    if (s.status === 'confirming') {
      // ainda contando os 10s; se a camera so agora leu a placa, guarda
      const p = this.pending.get(s.id);
      if (p && placa && !p.placa) p.placa = placa;
      this.checkpoint();
      return;
    }
    // a camera dessa vaga pode ter lido a placa segundos antes do sensor disparar
    const seen = this.lastPlate.get(s.id);
    this.lastPlate.delete(s.id);
    if (!placa && seen && Date.now() - seen.ts < PLATE_TTL_MS) placa = seen.placa;

    const prev = s.status; // free | reserved | cooldown
    if (prev === 'cooldown') this.cancelCooldown(s);
    this.setStatus(s, 'confirming');
    s.confirmEndsAt = Date.now() + this.confirmMs;
    const timer = setTimeout(() => this.confirmOccupied(s), this.confirmMs);
    this.pending.set(s.id, { prev, placa, timer });
    const reservedTicket = s.ticketId ? this.tickets.get(s.ticketId) : undefined;
    if (reservedTicket) this.emitDriver(reservedTicket);
    this.log('BACKEND', `${s.id}: presenca detectada${placa ? ` (placa ${placa})` : ''} — confirmando ocupacao em ${this.confirmMs / 1000}s`);
    this.emitState();
  }

  private onVacant(s: Spot) {
    if (s.status === 'confirming') {
      // esvaziou antes de confirmar: era so uma manobra ou alguem passando
      const p = this.pending.get(s.id);
      if (p) clearTimeout(p.timer);
      this.pending.delete(s.id);
      s.confirmEndsAt = undefined;
      if (p?.prev === 'cooldown') this.startCooldown(s);
      else this.setStatus(s, p?.prev ?? 'free');
      const reservedTicket = s.ticketId ? this.tickets.get(s.ticketId) : undefined;
      if (reservedTicket) this.emitDriver(reservedTicket);
      this.db.insertEvent({ spotId: s.id, sector: s.sector, eventType: 'false_positive', ticketId: s.ticketId });
      this.log('BACKEND', `${s.id}: esvaziou antes de ${this.confirmMs / 1000}s — leitura descartada (falso positivo)`, true);
      this.emitState();
      return;
    }
    // reserved/free/cooldown + vacant = a vaga ja esta vazia mesmo, nada muda
    // (importante: um 'vacant' do sensor NAO derruba uma reserva)
    if (s.status !== 'occupied') return;

    const dur = (Date.now() - s.since) / 1000;
    const tk = s.ticketId ? this.tickets.get(s.ticketId) : undefined;
    if (tk?.firstParkedAt) {
      tk.saidaTs = Date.now();
      tk.closedAt = tk.saidaTs;
      tk.status = 'saiu';
      this.addEvent(tk, 'saida', `Saida registrada da vaga ${s.id}`, s.id);
      this.emitDriver(tk);
    }
    this.db.insertEvent({ spotId: s.id, sector: s.sector, eventType: 'sensor_vacant', ticketId: s.ticketId, durationSec: dur });
    this.startCooldown(s);
    this.emitState();
  }

  // Passaram os 10s com a vaga ocupada: agora sim e ocupacao de verdade. E aqui
  // que a gente descobre QUEM parou (pela placa) e, se nao for o dono da
  // reserva, realoca o dono pra outra vaga em tempo real.
  private confirmOccupied(s: Spot) {
    this.db.atomic(() => this.applyConfirmedOccupation(s));
  }

  private applyConfirmedOccupation(s: Spot) {
    if (this.isHardware && !this.sensorReady(s.id)) { this.pauseSpot(s.id); this.emitState(); return; }
    const p = this.pending.get(s.id);
    this.pending.delete(s.id);
    s.confirmEndsAt = undefined;
    const placa = p?.placa;
    const reavaliacao = p?.prev === 'occupied'; // a camera leu a placa depois da confirmacao
    const occupationStartedAt = s.since;

    // quem e o carro? pela placa (LPR). sem placa, assume que e quem reservou
    const reservedOwner = s.ticketId ? this.tickets.get(s.ticketId) : undefined;
    const eligibleOwner = reservedOwner && !['saiu', 'expirado'].includes(reservedOwner.status) ? reservedOwner : undefined;
    const tk = this.ticketByPlate(placa) ?? (!this.isHardware && !placa ? eligibleOwner : undefined);

    if (this.isHardware && !placa && eligibleOwner) {
      this.setStatus(s, 'occupied');
      s.placa = undefined;
      this.emitDriver(eligibleOwner);
      this.db.insertEvent({ spotId: s.id, sector: s.sector, eventType: 'presence_without_identity', ticketId: eligibleOwner.ticket });
      this.emitState();
      return;
    }

    if (tk && tk.assignedSpot !== s.id) {
      // ele parou numa vaga diferente da que esta no app dele
      const ownerId = s.ticketId && s.ticketId !== tk.ticket ? s.ticketId : undefined;
      const anterior = tk.assignedSpot;

      // solta a vaga que estava guardada pra ele (ficou vazia pq ele foi pra outra)
      const orig = anterior ? this.spots.get(anterior) : undefined;
      if (orig && orig.ticketId === tk.ticket && orig.status === 'reserved') this.releaseSpot(orig);
      this.leaveWaiting(tk);

      tk.assignedSpot = s.id;
      tk.realocacoes++;
      if (ownerId) {
        this.log('BACKEND', `${s.id}: placa ${tk.placa} estacionou na vaga reservada do ticket ${ownerId} — realocando o outro motorista em tempo real`, true);
        this.addEvent(tk, 'realocado', `Voce estacionou na vaga ${s.id} (sua vaga designada era ${anterior}). Seu app foi atualizado para ${s.id}.`, s.id);
      } else {
        this.log('BACKEND', `${s.id}: placa ${tk.placa} estacionou em vaga livre diferente da designada (${anterior ?? 'nenhuma'}) — app atualizado`);
        this.addEvent(tk, 'realocado', `Voce estacionou na vaga ${s.id}${anterior ? ` em vez da ${anterior}` : ''}. Seu app foi atualizado.`, s.id);
      }

      // marca a vaga como dele ANTES de realocar o dono, pra ela nao ser ofertada de volta
      this.bindOccupied(s, tk);
      if (ownerId) this.reassign(this.tickets.get(ownerId), s.id, `Sua vaga ${s.id} foi ocupada por outro veiculo`);
    } else if (!tk && placa && eligibleOwner && eligibleOwner.placa !== placa) {
      // Identidade conhecida, sem ticket ativo: preservar a ocupação observada e realocar a reserva.
      this.bindOccupied(s, undefined, placa);
      this.reassign(eligibleOwner, s.id, `Sua vaga ${s.id} foi ocupada por outro veículo identificado`);
    } else {
      this.bindOccupied(s, tk, placa);
    }

    if (!reavaliacao) this.db.insertEvent({ spotId: s.id, sector: s.sector, eventType: 'sensor_occupied', ticketId: s.ticketId });
    else s.since = occupationStartedAt;
    this.log('BACKEND', reavaliacao
      ? `${s.id}: vaga reavaliada pela placa${tk ? ` — ticket ${tk.ticket} (placa ${tk.placa})` : ''}`
      : `${s.id}: ocupacao confirmada apos ${this.confirmMs / 1000}s${tk ? ` — ticket ${tk.ticket} (placa ${tk.placa})` : ''}`);
    this.emitState();
  }

  // A camera (LPR) de uma vaga leu uma placa. Isso NAO cria presenca — quem diz
  // que tem carro e o sensor. A camera so diz QUEM esta ali, e funciona em
  // qualquer ordem: antes do sensor (guarda por 30s), durante os 10s de
  // confirmacao (anexa) ou depois (reavalia quem esta na vaga).
  plateSeenAt(spotId: string, placaRaw?: string): { ok: true; aplicado: string } | { erro: string } {
    return this.db.atomic(() => this.applyPlate(spotId, placaRaw));
  }

  private applyPlate(spotId: string, placaRaw?: string): { ok: true; aplicado: string } | { erro: string } {
    this.expireReservations();
    const s = this.spots.get(spotId);
    if (!s) return { erro: 'vaga nao encontrada' };
    const placa = this.normalizePlaca(placaRaw);
    if (!placa) return { erro: 'placa invalida (esperado padrao Mercosul, ex.: ABC1D23)' };
    this.log('MQTT', `${s.id}: camera leu a placa ${placa}`);

    if (s.status === 'confirming') {
      const p = this.pending.get(s.id);
      if (p) p.placa = placa;
      this.checkpoint();
      return { ok: true, aplicado: 'confirmacao' };
    }
    if (s.status === 'occupied') {
      const tk = this.ticketByPlate(placa);
      if ((tk && (tk.ticket !== s.ticketId || tk.status !== 'estacionado')) || (!tk && s.placa !== placa)) {
        // a vaga foi confirmada achando que era o dono da reserva, mas e outro carro
        this.log('BACKEND', `${s.id}: placa ${placa} identificada apos a confirmacao — reavaliando quem esta na vaga`, true);
        this.pending.set(s.id, { prev: 'occupied', placa });
        this.confirmOccupied(s);
        return { ok: true, aplicado: 'reavaliacao' };
      }
      if (!s.placa) { s.placa = placa; this.emitState(); }
      return { ok: true, aplicado: 'registro' };
    }
    // free / reserved / cooldown: o carro ainda esta chegando; guarda pra quando o sensor disparar
    this.lastPlate.set(s.id, { placa, ts: Date.now() });
    this.checkpoint();
    return { ok: true, aplicado: 'aguardando_sensor' };
  }

  private bindOccupied(s: Spot, tk?: TicketRecord, placaSemTicket?: string) {
    this.setStatus(s, 'occupied');
    if (tk) {
      s.ticketId = tk.ticket;
      s.placa = tk.placa;
      tk.actualSpot = s.id;
      tk.firstParkedAt ??= Date.now();
      tk.reservationExpiresAt = undefined;
      tk.status = 'estacionado';
      this.addEvent(tk, 'estacionado', `Veiculo estacionado na vaga ${s.id}`, s.id);
      this.emitDriver(tk);
    } else {
      s.ticketId = undefined;
      s.placa = placaSemTicket; // ocupou na mao, sem ticket por tras
    }
  }

  // solta uma vaga reservada que ninguem vai mais usar; se tem gente na fila, ja vai pra ela
  private releaseSpot(s: Spot) {
    s.status = 'free'; s.ticketId = undefined; s.placa = undefined; s.since = Date.now();
    this.db.insertEvent({ spotId: s.id, sector: s.sector, eventType: 'freed' });
    this.serveWaiting(s);
  }

  // o dono da reserva perdeu a vaga: manda ele pra vaga livre mais perto, ou pra fila
  private reassign(tk: TicketRecord | undefined, lostSpot: string, motivo: string) {
    if (!tk || ['saiu', 'expirado'].includes(tk.status)) return;
    if (tk.actualSpot === lostSpot) tk.actualSpot = undefined; // ele nao esta mais "estacionado" ali
    const free = this.getSnapshot().filter((s) => s.available);
    if (free.length === 0) {
      tk.assignedSpot = undefined;
      tk.status = 'aguardando';
      if (!this.waiting.includes(tk.ticket)) this.waiting.push(tk.ticket);
      this.addEvent(tk, 'aguardando', `${motivo}. Nao ha vaga livre neste momento — voce recebera a proxima que liberar.`);
      this.db.insertEvent({ spotId: lostSpot, sector: this.spots.get(lostSpot)?.sector ?? '?', eventType: 'waiting', ticketId: tk.ticket });
      this.log('BACKEND', `Ticket ${tk.ticket} (placa ${tk.placa}) perdeu a vaga ${lostSpot} e entrou na fila — patio lotado`, true);
      this.emitDriver(tk);
      this.notifyReassign({ ticket: tk.ticket, placa: tk.placa, de: lostSpot, para: null, motivo });
      return;
    }
    this.assignSpot(tk, this.spots.get(free[0].id)!, lostSpot, motivo);
  }

  // reserva a vaga ns pro ticket e avisa o app dele
  private assignSpot(tk: TicketRecord, ns: Spot, lostSpot: string | null, motivo: string) {
    this.setStatus(ns, 'reserved');
    ns.ticketId = tk.ticket;
    ns.placa = undefined;
    tk.assignedSpot = ns.id;
    tk.status = 'reservado';
    tk.realocacoes++;
    this.leaveWaiting(tk);
    this.db.insertEvent({ spotId: ns.id, sector: ns.sector, eventType: 'reassigned', ticketId: tk.ticket });
    this.addEvent(tk, 'realocado', `${motivo}. Sua nova vaga e a ${ns.id} (setor ${ns.sector}).`, ns.id);
    this.log('BACKEND', `Ticket ${tk.ticket} (placa ${tk.placa}) realocado em tempo real: ${lostSpot ?? 'fila de espera'} -> ${ns.id}`, true);
    this.emitDriver(tk);
    this.notifyReassign({ ticket: tk.ticket, placa: tk.placa, de: lostSpot, para: ns.id, motivo });
    this.emitState();
  }

  // uma vaga acabou de ficar livre: se tem alguem esperando, ja e dele
  private serveWaiting(s: Spot) {
    if (!this.sensorReady(s.id)) return;
    while (this.waiting.length > 0) {
      const id = this.waiting.shift()!;
      const tk = this.tickets.get(id);
      if (tk && !tk.firstParkedAt && tk.reservationExpiresAt && Date.now() >= tk.reservationExpiresAt) {
        this.expireTicket(tk); continue;
      }
      if (tk && tk.status === 'aguardando') {
        this.assignSpot(tk, s, null, 'Uma vaga foi liberada');
        return;
      }
    }
  }

  private leaveWaiting(tk: TicketRecord) {
    const i = this.waiting.indexOf(tk.ticket);
    if (i >= 0) this.waiting.splice(i, 1);
  }

  private startCooldown(s: Spot) {
    this.setStatus(s, 'cooldown');
    s.cooldownEndsAt = Date.now() + this.debounceMs;
    this.log('BACKEND', `${s.id}: vaga vazia, debounce de ${this.debounceMs / 1000}s iniciado`, true);

    const timer = setTimeout(() => this.db.atomic(() => {
      this.cooldownTimers.delete(s.id);
      s.cooldownEndsAt = undefined;
      if (this.isHardware && !this.sensorReady(s.id)) { this.emitState(); return; }
      this.setStatus(s, 'free');
      s.ticketId = undefined;
      s.placa = undefined;
      this.db.insertEvent({ spotId: s.id, sector: s.sector, eventType: 'freed' });
      this.log('BACKEND', `${s.id}: vacancia confirmada, status -> free`);
      this.serveWaiting(s);
      this.emitState();
    }), this.debounceMs);

    this.cooldownTimers.set(s.id, timer);
  }

  private cancelCooldown(s: Spot) {
    const t = this.cooldownTimers.get(s.id);
    if (t) clearTimeout(t);
    this.cooldownTimers.delete(s.id);
    s.cooldownEndsAt = undefined;
  }

  // CANCELA: pega a vaga livre mais perto e emite o ticket. A placa pode vir da
  // camera LPR da entrada (?placa=...); se nao vier, a gente inventa uma pra demo.
  allocateNearest(placaLida?: string): Voucher | null {
    return this.db.atomic(() => this.applyAllocation(placaLida));
  }

  private applyAllocation(placaLida?: string): Voucher | null {
    this.expireReservations();
    // a camera pode ler a mesma placa duas vezes: quem ja tem ticket ativo nao ganha outro
    const placaNorm = this.normalizePlaca(placaLida);
    if (this.isHardware && !placaNorm) throw new BadRequestException('Informe uma placa válida ou utilize a câmera da entrada.');
    const ativo = this.ticketByPlate(placaNorm);
    if (ativo && (ativo.status === 'reservado' || ativo.status === 'estacionado' || ativo.status === 'aguardando')) {
      this.log('API', `placa ${placaNorm} ja tem ticket ativo (${ativo.ticket}) — reaproveitado`);
      const vaga = ativo.assignedSpot ?? ativo.actualSpot ?? '';
      return { ticket: ativo.ticket, vaga, setor: this.spots.get(vaga)?.sector ?? '?', placa: ativo.placa, emitidoEm: new Date(ativo.entradaTs).toISOString(), reservaExpiraEm: ativo.reservationExpiresAt ? new Date(ativo.reservationExpiresAt).toISOString() : null };
    }
    const free = this.getSnapshot().filter((s) => s.available);
    if (free.length === 0) {
      this.log('API', 'GET /vagas/proxima-disponivel -> {"erro":"lotado"}', true);
      return null;
    }
    const s = this.spots.get(free[0].id)!;
    this.ticketSeq++;
    const ticket = `SP${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(this.ticketSeq).padStart(4, '0')}`;
    const placa = placaNorm ?? this.genPlaca();
    s.ticketId = ticket;
    s.placa = undefined;
    this.setStatus(s, 'reserved');
    this.db.insertEvent({ spotId: s.id, sector: s.sector, eventType: 'reserved', ticketId: ticket });
    this.log('API', `GET /vagas/proxima-disponivel -> 200 {"vaga":"${s.id}","placa":"${placa}"}`);
    this.log('BACKEND', `${s.id}: free -> reserved | ticket ${ticket} | placa ${placa}`);

    const issuedAt = Date.now();
    const rec: TicketRecord = {
      ticket, placa, originalSpot: s.id, assignedSpot: s.id,
      entradaTs: issuedAt, status: 'reservado', realocacoes: 0, eventos: [],
      accessToken: randomBytes(24).toString('hex'), reservationExpiresAt: issuedAt + this.reservationMs,
    };
    this.addEvent(rec, 'emitido', `Ticket emitido na cancela. Sua vaga: ${s.id} (setor ${s.sector}).`, s.id);
    this.tickets.set(ticket, rec);
    this.plateIndex.set(placa, ticket);

    const voucher: Voucher = { ticket, vaga: s.id, setor: s.sector, placa, emitidoEm: new Date(rec.entradaTs).toISOString(), reservaExpiraEm: new Date(rec.reservationExpiresAt!).toISOString() };
    this.recentVouchers = [voucher, ...this.recentVouchers].slice(0, 12);
    this.gateway?.emitTicket(voucher);
    this.emitState();
    return voucher;
  }

  // -------------------------------------------------------------------------
  // App do motorista
  // -------------------------------------------------------------------------
  getDriverView(ticketId: string): DriverView | null {
    this.expireReservations();
    const tk = this.tickets.get(ticketId);
    return tk ? this.buildDriverView(tk) : null;
  }

  private buildDriverView(tk: TicketRecord): DriverView {
    const spot = tk.assignedSpot ? this.spots.get(tk.assignedSpot) : undefined;
    const mine = spot && spot.ticketId === tk.ticket ? spot : undefined;
    return {
      ticket: tk.ticket,
      placa: tk.placa,
      setor: spot?.sector ?? null,
      vaga: tk.assignedSpot ?? null,
      vagaOriginal: tk.originalSpot,
      vagaStatus: mine?.status ?? null,
      status: tk.status,
      realocacoes: tk.realocacoes,
      eventos: tk.eventos,
      emitidoEm: new Date(tk.entradaTs).toISOString(),
      atualizadoEm: new Date().toISOString(),
      reservaExpiraEm: tk.reservationExpiresAt && !['saiu', 'expirado'].includes(tk.status) ? new Date(tk.reservationExpiresAt).toISOString() : null,
      confirmacaoAte: this.confirmingArrival(tk)?.confirmEndsAt ? new Date(this.confirmingArrival(tk)!.confirmEndsAt!).toISOString() : null,
      estacionadoEm: tk.firstParkedAt ? new Date(tk.firstParkedAt).toISOString() : null,
      encerradoEm: tk.closedAt ? new Date(tk.closedAt).toISOString() : null,
      duracaoSegundos: Math.max(0, Math.floor(((tk.closedAt ?? Date.now()) - tk.entradaTs) / 1000)),
      leituraValida: !!mine && this.sensorReady(mine.id),
    };
  }

  // -------------------------------------------------------------------------
  // Consulta dos tickets em acompanhamento
  // -------------------------------------------------------------------------
  getTicketsSummary(): TicketSummary[] {
    return [...this.tickets.values()]
      .sort((a, b) => b.entradaTs - a.entradaTs)
      .map((t) => ({
        ticket: t.ticket,
        placa: t.placa,
        vaga: t.assignedSpot ?? t.actualSpot ?? '—',
        status: t.status,
        realocado: t.realocacoes > 0,
      }));
  }

  report() {
    const snap = this.getSnapshot();
    const porSetor = SECTORS.map((sec) => {
      const list = snap.filter((s) => s.sector === sec.id);
      const ocupadas = list.filter((s) => s.status === 'occupied' || s.status === 'reserved' || s.status === 'confirming').length;
      return { setor: sec.id, nome: sec.name, total: list.length, ocupadas, livres: list.filter((s) => s.available).length };
    }).filter(s => s.total > 0);
    return {
      porSetor,
      permanenciaMediaSec: this.db.avgDuration(),
      totalTickets: this.db.countByType('reserved'),
      realocacoes: this.db.countByType('reassigned'),
      falsosPositivos: this.db.countByType('false_positive'),
      aguardandoVaga: this.waiting.length,
      atualizadoEm: new Date().toISOString(),
    };
  }

  resetAll() {
    for (const t of this.cooldownTimers.values()) clearTimeout(t);
    this.cooldownTimers.clear();
    for (const p of this.pending.values()) clearTimeout(p.timer);
    this.pending.clear();
    for (const s of this.spots.values()) {
      s.status = 'free'; s.since = Date.now(); s.ticketId = undefined; s.placa = undefined;
      s.cooldownEndsAt = undefined; s.confirmEndsAt = undefined;
    }
    // Sequência preservada: reset de demonstração não reutiliza identificadores.
    this.recentVouchers = [];
    this.tickets.clear();
    this.plateIndex.clear();
    this.waiting = [];
    this.lastPlate.clear();
    this.gateway?.emitTickets(this.recentVouchers);
    this.log('BACKEND', 'Sistema reiniciado, todas as vagas livres');
    this.emitState();
  }
}
