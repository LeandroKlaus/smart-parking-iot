import { forwardRef, Inject } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { DriverView, LogLine, ReassignEvent, SimStatus, Spot, Voucher } from '../types';
import { ParkingService } from './parking.service';
import { ConfigService } from '@nestjs/config';
import { operatorAccess } from '../access';

// Manda o estado pro painel em tempo real via WebSocket (nada de ficar
// perguntando de tempos em tempos pro servidor, ele que empurra).
// O app do motorista entra numa "sala" do ticket dele e so recebe o que e dele.
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class ParkingGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;

  constructor(
    @Inject(forwardRef(() => ParkingService)) private parking: ParkingService,
    private config: ConfigService,
  ) {}

  // quando alguem abre o painel, ja manda o patio inteiro + os ultimos tickets
  handleConnection(client: Socket) {
    const { ticket, token } = client.handshake.auth ?? {};
    if (ticket && token) {
      if (!this.parking.validateDriverAccess(String(ticket), String(token))) { client.disconnect(true); return; }
      client.data.driverTicket = String(ticket);
      client.join(`ticket:${ticket}`);
      client.emit('ticket-update', this.parking.getDriverView(String(ticket)));
      return;
    }
    if (!operatorAccess(this.config, client.handshake.headers, client.handshake.address)) { client.disconnect(true); return; }
    client.data.operator = true;
    client.join('operators');
    this.operatorSnapshot(client);
  }

  @SubscribeMessage('sync-operator')
  syncOperator(@ConnectedSocket() client: Socket) {
    if (client.data.operator !== true) return;
    this.operatorSnapshot(client);
  }

  private operatorSnapshot(client: Socket) {
    client.emit('state', this.parking.getSnapshot());
    client.emit('tickets', this.parking.getRecentVouchers());
    client.emit('hardware', this.parking.hardwareStatus());
    client.emit('logs', this.parking.getRecentLogs());
  }

  // o app do motorista diz qual ticket quer acompanhar; entra na sala e ja
  // recebe a foto atual. Dali em diante recebe 'ticket-update' a cada mudanca.
  @SubscribeMessage('watch-ticket')
  watchTicket(@ConnectedSocket() client: Socket, @MessageBody() ticket: string) {
    const code = String(ticket ?? '').trim();
    if (!code) return;
    if (!client.data.operator && client.data.driverTicket !== code) return;
    client.join(`ticket:${code}`);
    const view = this.parking.getDriverView(code);
    client.emit('ticket-update', view ?? { ticket: code, erro: 'ticket nao encontrado' });
  }

  @SubscribeMessage('unwatch-ticket')
  unwatchTicket(@ConnectedSocket() client: Socket, @MessageBody() ticket: string) {
    client.leave(`ticket:${String(ticket ?? '').trim()}`);
  }

  emitState(state: Spot[]) {
    this.server?.to('operators').emit('state', state);
  }

  emitLog(line: LogLine) {
    this.server?.to('operators').emit('log', line);
  }

  // ticket que acabou de sair (da cancela na mao ou da simulacao)
  emitTicket(voucher: Voucher) {
    this.server?.to('operators').emit('ticket', voucher);
  }

  // manda a lista toda de tickets (uso no reset pra limpar o feed)
  emitTickets(vouchers: Voucher[]) {
    this.server?.to('operators').emit('tickets', vouchers);
  }

  // como ta a simulacao agora
  emitSim(status: SimStatus) {
    this.server?.to('operators').emit('sim', status);
  }

  // so pra quem esta acompanhando esse ticket (o app do motorista)
  emitTicketUpdate(view: DriverView) {
    this.server?.to(`ticket:${view.ticket}`).emit('ticket-update', view);
  }

  // alguem ganhou vaga nova: o painel mostra na hora
  emitReassign(ev: ReassignEvent) {
    this.server?.to('operators').emit('realocacao', ev);
  }
}
