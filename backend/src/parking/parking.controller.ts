import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Headers, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DbService } from '../db/db.service';
import { ParkingService } from './parking.service';
import { SimulationService } from './simulation.service';
import { SimProfile } from '../types';
import { DemoService } from './demo.service';

@Controller('api')
export class ParkingController {
  constructor(
    private parking: ParkingService,
    private sim: SimulationService,
    private demo: DemoService,
    private config: ConfigService,
    private db: DbService,
  ) {}

  @Get('config')
  runtime() { return this.parking.hardwareStatus(); }

  @Get('hardware')
  hardware() { return this.parking.hardwareStatus(); }

  @Get('historico')
  events() { return this.db.recentEvents(); }

  @Get('hardware/leituras')
  readings() { return this.db.recentReadings(); }

  @Post('banco/backup')
  backup() { return this.db.backup(); }

  @Post('hardware/camera')
  camera(@Body() body: { local: string; online: boolean; error?: string }, @Headers('x-hardware-key') key?: string) {
    this.requireKey(key);
    const local = String(body?.local ?? '').trim();
    if (local !== 'entrada' && !this.parking.getSpot(local)) throw new BadRequestException('Ponto de câmera inválido.');
    if (typeof body?.online !== 'boolean') throw new BadRequestException('online deve ser booleano.');
    return this.parking.cameraHeartbeat(local, body.online, String(body.error ?? '').slice(0, 200));
  }

  // como ta cada vaga agora
  @Get('spots')
  spots() {
    return this.parking.getSnapshot();
  }

  // CANCELA: pega a vaga livre mais perto e cospe o voucher. A camera LPR da
  // entrada pode mandar a placa lida em ?placa=ABC1D23 (senao a gente inventa uma)
  @Get('vagas/proxima-disponivel')
  async proxima(@Query('placa') placa?: string) {
    this.requireManualMode();
    const voucher = this.parking.allocateNearest(placa === undefined ? undefined : this.validPlate(placa));
    if (!voucher) return { erro: 'lotado' };
    return voucher;
  }

  // numeros pro BI (ocupacao por setor, tempo medio, realocacoes, etc)
  @Get('relatorios/ocupacao')
  report() {
    return this.parking.report();
  }

  // joga uma leitura de sensor na mao (pra testar sem o hardware/MQTT).
  // a placa e o que a camera da vaga leu; e com ela que o backend sabe se foi
  // o motorista certo que estacionou
  @Post('sensor/:spotId')
  async sensor(@Param('spotId') spotId: string, @Body() body: { status: 'occupied' | 'vacant'; placa?: string }) {
    this.requireDemo();
    this.requireManualMode();
    if (!this.parking.getSpot(spotId)) throw new NotFoundException('Vaga não encontrada.');
    if (!body || !['occupied', 'vacant'].includes(body.status)) throw new BadRequestException('Status deve ser occupied ou vacant.');
    await this.parking.handleSensor(spotId, body.status, body.placa === undefined ? undefined : this.validPlate(body.placa));
    return { ok: true };
  }

  // CAMERA (LPR): a placa lida por uma camera. local = 'entrada' (cancela: emite
  // o ticket com essa placa) ou o id de uma vaga (diz QUEM esta naquela vaga;
  // a presenca em si vem do sensor, em qualquer ordem)
  @Post('lpr')
  lpr(@Body() body: { placa: string; local?: string }, @Headers('x-hardware-key') key?: string) {
    this.requireKey(key);
    this.requireManualMode();
    const plate = this.validPlate(body?.placa);
    const local = String(body?.local ?? 'entrada').trim();
    if (!local || local.toLowerCase() === 'entrada') {
      this.parking.recordPlate('entrada', plate);
      const voucher = this.parking.allocateNearest(plate);
      return voucher ?? { erro: 'lotado' };
    }
    if (!this.parking.getSpot(local.toUpperCase())) throw new NotFoundException('Vaga não encontrada.');
    this.parking.recordPlate(local.toUpperCase(), plate);
    return this.parking.plateSeenAt(local.toUpperCase(), plate);
  }

  // APP DO MOTORISTA: a foto atual do ticket dele (o resto vem por websocket)
  @Get('app/:ticket')
  app(@Param('ticket') ticket: string) {
    const view = this.parking.getDriverView(ticket);
    if (!view) return { erro: 'ticket nao encontrado' };
    return view;
  }

  @Get('ticket-access/:ticket')
  ticketAccess(@Param('ticket') ticket: string) {
    const access = this.parking.getTicketAccess(ticket);
    if (!access) throw new NotFoundException('Ticket nao encontrado.');
    return access;
  }

  @Get('driver/:ticket')
  driver(@Param('ticket') ticket: string, @Query('token') token?: string) {
    if (!this.parking.validateDriverAccess(ticket, token ?? '')) throw new ForbiddenException('Link de ticket invalido. Abra o QR emitido na cancela.');
    return this.parking.getDriverView(ticket);
  }

  // Lista os tickets para acompanhamento operacional.
  @Get('tickets')
  tickets() {
    return this.parking.getTicketsSummary();
  }

  @Post('reset')
  async reset() {
    this.requireDemo();
    this.demo.reset();
    this.sim.reset();
    this.parking.resetAll();
    return { ok: true };
  }

  // --- a simulacao de movimento do patio -----------------------------------

  // liga a simulacao (da pra ja mandar o perfil junto)
  @Post('sim/start')
  simStart(@Body() body: { profile?: SimProfile }) {
    this.requireDemo();
    this.requireManualMode();
    return this.sim.start(body?.profile);
  }

  // para de deixar carro novo entrar (os que ja tao la continuam saindo)
  @Post('sim/stop')
  simStop() {
    return this.sim.stop();
  }

  // troca a intensidade (calmo | normal | pico)
  @Post('sim/profile')
  simProfile(@Body() body: { profile: SimProfile }) {
    this.requireDemo();
    return this.sim.setProfile(body.profile);
  }

  // como ta a simulacao
  @Get('sim/status')
  simStatus() {
    return this.sim.status();
  }

  // encena o "estacionou na vaga reservada de outro" pra mostrar a realocacao
  // em tempo real (o resultado chega pelo websocket depois dos 10s de confirmacao)
  @Post('sim/incidente')
  simIncidente() {
    this.requireDemo();
    this.requireManualMode();
    return this.sim.triggerWrongSpot();
  }

  @Get('demo/status')
  demoStatus() { return this.demo.status(); }

  @Post('demo/start')
  demoStart() { this.requireDemo(); return this.demo.start(); }

  @Post('demo/stop')
  demoStop() { return this.demo.cancel(); }

  private validPlate(value: unknown): string {
    if (typeof value !== 'string') throw new BadRequestException('Placa obrigatória.');
    const plate = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(plate)) throw new BadRequestException('Placa inválida.');
    return plate;
  }

  private requireManualMode() {
    if (this.demo.status().running) throw new ConflictException('Aguarde ou interrompa o roteiro guiado antes de operar manualmente.');
  }

  private requireDemo() {
    if (this.parking.isHardware) throw new ForbiddenException('Operação simulada desativada no modo hardware.');
  }

  private requireKey(key?: string) {
    const expected = this.config.get<string>('HARDWARE_API_KEY', '');
    if (expected && key !== expected) throw new ForbiddenException('Chave de integração inválida.');
  }
}
