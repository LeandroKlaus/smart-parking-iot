import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ParkingService } from './parking.service';
import { ParkingGateway } from './parking.gateway';
import { ReassignEvent, SimProfile, SimStatus } from '../types';

// Gera o movimento do patio. A ideia é imitar um estacionamento de shopping
// de verdade, em 3 etapas pra cada carro:
//   1. chega na cancela          -> pega a vaga mais perto (ticket)
//   2. anda ate a vaga           -> sensor "occupied" (10s depois vira ocupacao)
//   3. fica um tempo e vai embora -> sensor "vacant" (ai entra o debounce)
//
// As chegadas sao aleatorias (Poisson) e o tempo que cada um fica varia: a
// maioria fica pouco e poucos ficam muito. Tudo em tempo comprimido pra dar
// pra ver na apresentacao, mas com a dinamica igual a da vida real.
//
// Se um carro virtual e realocado pelo backend (alguem tomou a vaga dele), ele
// "ve no app" a vaga nova e dirige ate la.

interface Car {
  spotId: string;
  ticket: string;
  placa: string;
  driveTimer?: NodeJS.Timeout;
  dwellTimer?: NodeJS.Timeout;
}

const PROFILES: Record<SimProfile, { meanArrivalMs: number; label: string }> = {
  calmo: { meanArrivalMs: 5500, label: 'Calmo' },
  normal: { meanArrivalMs: 2800, label: 'Normal' },
  pico: { meanArrivalMs: 1300, label: 'Horario de pico' },
};

// tempo comprimido pra demo (segundos, nao horas)
const DRIVE_MIN_MS = 3000; // quanto o carro demora pra chegar na vaga depois do ticket
const DRIVE_MAX_MS = 8000;

@Injectable()
export class SimulationService implements OnModuleInit {
  private running = false;
  private profile: SimProfile = 'normal';
  private arrivalTimer?: NodeJS.Timeout;
  private cars = new Map<string, Car>();
  private startedAt = 0;
  private arrivals = 0;
  private rejected = 0;

  constructor(
    private parking: ParkingService,
    private gateway: ParkingGateway,
    config: ConfigService,
  ) {
    const p = config.get('SIM_PROFILE', 'normal') as SimProfile;
    if (PROFILES[p]) this.profile = p;
  }

  // so aqui o ParkingService ja existe de verdade (por causa do forwardRef com
  // o gateway, no construtor ele ainda e uma casca vazia)
  onModuleInit() {
    this.parking.onReassign((ev) => this.onCarReassigned(ev));
  }

  status(): SimStatus {
    return {
      running: this.running,
      profile: this.profile,
      ativos: this.cars.size,
      chegadas: this.arrivals,
      rejeitados: this.rejected,
      desdeMs: this.running ? Date.now() - this.startedAt : 0,
    };
  }

  start(profile?: SimProfile): SimStatus {
    if (profile && PROFILES[profile]) this.profile = profile;
    if (this.running) {
      this.emitStatus();
      return this.status();
    }
    this.running = true;
    this.startedAt = Date.now();
    this.arrivals = 0;
    this.rejected = 0;
    this.log(`simulacao iniciada — perfil ${PROFILES[this.profile].label}`);
    this.scheduleArrival();
    this.emitStatus();
    return this.status();
  }

  stop(): SimStatus {
    this.running = false;
    if (this.arrivalTimer) clearTimeout(this.arrivalTimer);
    this.arrivalTimer = undefined;
    this.log('simulacao pausada — sem novas chegadas (carros estacionados continuam saindo)');
    this.emitStatus();
    return this.status();
  }

  setProfile(profile: SimProfile): SimStatus {
    if (!PROFILES[profile]) return this.status();
    this.profile = profile;
    this.log(`perfil de fluxo alterado para ${PROFILES[profile].label}`);
    this.emitStatus();
    return this.status();
  }

  // zera tudo (timers e carros) — chamado quando da reset no patio
  reset() {
    this.running = false;
    if (this.arrivalTimer) clearTimeout(this.arrivalTimer);
    this.arrivalTimer = undefined;
    for (const c of this.cars.values()) {
      if (c.driveTimer) clearTimeout(c.driveTimer);
      if (c.dwellTimer) clearTimeout(c.dwellTimer);
    }
    this.cars.clear();
    this.arrivals = 0;
    this.rejected = 0;
    this.emitStatus();
  }

  // --- a vida de um carro, do start ao fim ----------------------------------

  private scheduleArrival() {
    if (!this.running) return;
    const delay = this.expDelay(PROFILES[this.profile].meanArrivalMs);
    this.arrivalTimer = setTimeout(() => this.onArrival(), delay);
  }

  private onArrival() {
    if (!this.running) return;
    this.arrivals++;
    const voucher = this.parking.allocateNearest();
    if (!voucher) {
      this.rejected++;
      this.log('carro chegou na cancela, mas o patio estava lotado — motorista desistiu', true);
    } else {
      const car: Car = { spotId: voucher.vaga, ticket: voucher.ticket, placa: voucher.placa };
      this.cars.set(voucher.ticket, car);
      const driveMs = this.rand(DRIVE_MIN_MS, DRIVE_MAX_MS);
      this.log(`${voucher.vaga}: ticket ${voucher.ticket} (placa ${voucher.placa}) retirado — carro a caminho da vaga (~${Math.round(driveMs / 1000)}s)`);
      car.driveTimer = setTimeout(() => this.onPark(car), driveMs);
    }
    this.emitStatus();
    this.scheduleArrival();
  }

  private onPark(car: Car) {
    car.driveTimer = undefined;
    const spot = this.parking.getSpot(car.spotId);
    // a vaga nao e mais dele (reset, ou alguem mexeu na mao) — desiste
    if (!spot || spot.ticketId !== car.ticket) {
      this.cars.delete(car.ticket);
      this.emitStatus();
      return;
    }
    if (spot.status === 'reserved') {
      // o sensor da vaga ve o carro e a camera le a placa; o backend confirma em 10s
      void this.parking.handleSensor(car.spotId, 'occupied', car.placa);
    }
    // (se ja estava confirming/occupied, alguem marcou a chegada dele pelo painel)
    const dwellMs = this.sampleDwellMs();
    this.log(`${car.spotId}: carro estacionou — permanencia prevista de ${Math.round(dwellMs / 1000)}s`);
    if (car.dwellTimer) clearTimeout(car.dwellTimer);
    car.dwellTimer = setTimeout(() => this.onLeave(car), dwellMs);
    this.emitStatus();
  }

  private onLeave(car: Car) {
    car.dwellTimer = undefined;
    const spot = this.parking.getSpot(car.spotId);
    this.cars.delete(car.ticket);
    if (spot && spot.ticketId === car.ticket && (spot.status === 'occupied' || spot.status === 'confirming')) {
      this.log(`${car.spotId}: carro saindo (ticket ${car.ticket}) — iniciando vacancia`);
      void this.parking.handleSensor(car.spotId, 'vacant');
    }
    this.emitStatus();
  }

  // o backend deu vaga nova pra um ticket: se for um carro virtual, ele "olha o
  // app" e dirige ate a vaga nova (ou espera, se entrou na fila)
  private onCarReassigned(ev: ReassignEvent) {
    const car = this.cars.get(ev.ticket);
    if (!car) return;
    if (car.driveTimer) clearTimeout(car.driveTimer);
    if (car.dwellTimer) clearTimeout(car.dwellTimer);
    car.driveTimer = undefined;
    car.dwellTimer = undefined;
    if (!ev.para) {
      car.spotId = '';
      this.log(`ticket ${ev.ticket} (placa ${ev.placa}) ficou sem vaga — aguardando no app a proxima que liberar`, true);
      return;
    }
    car.spotId = ev.para;
    const driveMs = this.rand(DRIVE_MIN_MS, DRIVE_MAX_MS);
    this.log(`ticket ${ev.ticket} (placa ${ev.placa}) viu a nova vaga ${ev.para} no app — a caminho (~${Math.round(driveMs / 1000)}s)`);
    car.driveTimer = setTimeout(() => this.onPark(car), driveMs);
    this.emitStatus();
  }

  // Monta o caso de proposito: chegam dois carros e o primeiro (que se perdeu)
  // estaciona na vaga reservada do segundo. Depois dos 10s de confirmacao o
  // backend pega pela placa, atualiza o app do primeiro pra vaga onde ele
  // parou e realoca o segundo pra vaga livre mais perto — tudo em tempo real,
  // É o que o botão de demonstração do painel chama.
  triggerWrongSpot() {
    const offender = this.parking.allocateNearest();
    if (!offender) return { erro: 'patio lotado' };
    const victim = this.parking.allocateNearest();
    if (!victim) return { erro: 'sao necessarias ao menos 2 vagas livres para encenar o cenario' };

    const oCar: Car = { spotId: victim.vaga, ticket: offender.ticket, placa: offender.placa };
    const vCar: Car = { spotId: victim.vaga, ticket: victim.ticket, placa: victim.placa };
    this.cars.set(offender.ticket, oCar);
    this.cars.set(victim.ticket, vCar);

    const confirmSec = this.parking.confirmSeconds;
    this.log(`cenario: placa ${offender.placa} (ticket ${offender.ticket}) se confundiu e esta estacionando na vaga ${victim.vaga}, reservada para a placa ${victim.placa} — em ${confirmSec}s o sistema confirma e realoca`, true);

    // o carro errado para na vaga da vitima; a camera le a placa dele
    void this.parking.handleSensor(victim.vaga, 'occupied', offender.placa);
    oCar.dwellTimer = setTimeout(() => this.onLeave(oCar), this.sampleDwellMs());
    // a vitima nao dirige pra lugar nenhum ainda: quando o backend confirmar e
    // realocar, o onCarReassigned manda ela pra vaga nova

    this.emitStatus();
    return {
      offenderTicket: offender.ticket,
      offenderPlaca: offender.placa,
      wrongSpot: victim.vaga,
      victimTicket: victim.ticket,
      victimPlaca: victim.placa,
      confirmaEmSeg: confirmSec,
    };
  }

  // --- as contas estatisticas -----------------------------------------------

  // quanto tempo o carro fica: 65% rapidinho, 25% medio, 10% demora (tempo comprimido)
  private sampleDwellMs(): number {
    const r = Math.random();
    if (r < 0.65) return this.rand(40, 90) * 1000; // visita rapida
    if (r < 0.9) return this.rand(90, 180) * 1000; // visita media
    return this.rand(180, 300) * 1000; // ficou bastante
  }

  // tempo entre uma chegada e outra ~ exponencial (Poisson, chegada aleatoria)
  private expDelay(meanMs: number): number {
    const u = Math.max(1e-9, 1 - Math.random());
    return Math.round(-meanMs * Math.log(u));
  }

  private rand(min: number, max: number): number {
    return Math.floor(min + Math.random() * (max - min + 1));
  }

  private log(msg: string, warn = false) {
    this.gateway?.emitLog({ ts: Date.now(), src: 'SIM', msg, warn });
  }

  private emitStatus() {
    this.gateway?.emitSim(this.status());
  }
}
