import { ConflictException, Injectable, OnModuleDestroy } from '@nestjs/common';
import { ParkingService } from './parking.service';
import { SimulationService } from './simulation.service';
import { ParkingGateway } from './parking.gateway';
import { Voucher } from '../types';

// Roteiro determinístico. Usa as mesmas regras do domínio; não precisa de IoT/OCR.
@Injectable()
export class DemoService implements OnModuleDestroy {
  private run = 0;
  private timer?: NodeJS.Timeout;
  private finishWait?: () => void;
  private state = {
    running: false, stage: 0, message: 'Pronto para iniciar.',
    tickets: [] as Voucher[], error: false,
  };

  constructor(private parking: ParkingService, private sim: SimulationService, private gateway: ParkingGateway) {}

  status() { return this.state; }

  private update(stage: number, message: string) {
    this.state = { ...this.state, stage, message };
    this.gateway.server?.to('operators').emit('demo', this.state);
  }

  // A espera pode ser cancelada sem deixar timers do roteiro executando depois.
  private wait(ms: number) {
    return new Promise<void>((resolve) => {
      this.finishWait = resolve;
      this.timer = setTimeout(() => { this.timer = undefined; this.finishWait = undefined; resolve(); }, ms);
    });
  }

  cancel() {
    this.run++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.finishWait?.();
    this.finishWait = undefined;
    this.state = { ...this.state, running: false };
    this.update(this.state.stage, 'Roteiro interrompido. O estado atual foi preservado. Reinicie para repetir.');
    return this.state;
  }

  reset() {
    this.cancel();
    this.state = { running: false, stage: 0, message: '', tickets: [], error: false };
    this.update(0, 'Pronto para iniciar.');
  }

  start() {
    if (this.state.running) throw new ConflictException('A demonstração já está em andamento.');
    this.sim.reset();
    this.parking.resetAll();
    const id = ++this.run;
    this.state = { running: true, stage: 1, message: '', tickets: [], error: false };
    // Os timers de confirmação/liberação permanecem os reais do ParkingService.
    void this.execute(id).catch((e) => {
      if (id !== this.run) return;
      this.state = { ...this.state, running: false, error: true };
      this.update(this.state.stage, `Falha na demonstração: ${e.message}`);
    });
    return this.state;
  }

  private async execute(id: number) {
    const active = () => id === this.run;
    const pause = async (ms: number) => { await this.wait(ms); return active(); };
    const first = this.parking.allocateNearest('DEM1A01');
    const second = this.parking.allocateNearest('DEM2B02');
    if (!first || !second) throw new Error('Não foi possível emitir os tickets.');
    this.state.tickets = [first, second];
    this.update(1, `Entrada registrada: dois tickets emitidos. DEM1A01 recebe ${first.vaga}; DEM2B02 recebe ${second.vaga}.`);
    if (!await pause(3500)) return;

    this.update(2, 'Teste de falso positivo: uma presença breve será descartada antes da confirmação.');
    await this.parking.handleSensor(first.vaga, 'occupied');
    if (!await pause(Math.min(1500, this.parking.confirmSeconds * 500))) return;
    await this.parking.handleSensor(first.vaga, 'vacant');
    if (!await pause(2500)) return;

    this.update(3, `Vaga tomada: DEM1A01 ocupa ${second.vaga}, reservada para DEM2B02. Identificação recebida; aguardando ${this.parking.confirmSeconds}s.`);
    this.parking.plateSeenAt(second.vaga, first.placa);
    await this.parking.handleSensor(second.vaga, 'occupied');
    if (!await pause(this.parking.confirmSeconds * 1000 + 500)) return;
    const reassigned = this.parking.getDriverView(second.ticket);
    if (!reassigned?.vaga || reassigned.vaga === second.vaga) throw new Error('A realocação não ocorreu.');
    this.update(4, `Realocação concluída: DEM1A01 ficou em ${second.vaga}; DEM2B02 recebeu ${reassigned.vaga}. Veja os dois apps.`);
    if (!await pause(4500)) return;

    this.update(5, `DEM2B02 chega à nova vaga ${reassigned.vaga}. Confirmando estacionamento correto.`);
    this.parking.plateSeenAt(reassigned.vaga, second.placa);
    await this.parking.handleSensor(reassigned.vaga, 'occupied');
    if (!await pause(this.parking.confirmSeconds * 1000 + 500)) return;
    if (this.parking.getDriverView(second.ticket)?.status !== 'estacionado') throw new Error('O segundo estacionamento não foi confirmado.');
    this.update(5, 'Os dois veículos estão estacionados. O app mostra a vaga efetivamente utilizada.');
    if (!await pause(3500)) return;

    this.update(6, 'Saída registrada dos dois veículos. As vagas aguardam o intervalo de liberação; a permanência foi encerrada.');
    await this.parking.handleSensor(second.vaga, 'vacant');
    await this.parking.handleSensor(reassigned.vaga, 'vacant');
    if (!await pause(2500)) return;

    this.update(7, 'Saídas registradas no histórico. As vagas aguardam a confirmação de vacância.');
    while (active() && [second.vaga, reassigned.vaga].some((spot) => this.parking.getSpot(spot)?.status !== 'free')) {
      if (!await pause(500)) return;
    }
    if (!active()) return;
    this.state.running = false;
    this.update(8, 'Fluxo concluído: saídas registradas, vagas livres e eventos gravados no histórico. Você pode repetir ou usar o tráfego aleatório no painel.');
  }

  onModuleDestroy() { this.cancel(); }
}
