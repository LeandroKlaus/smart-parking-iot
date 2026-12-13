// 'confirming' = o sensor viu presenca, mas a vaga so vira 'occupied' depois de
// OCCUPANCY_CONFIRM_SECONDS (regra dos 10s). 'cooldown' = o carro saiu e a vaga
// espera DEBOUNCE_SECONDS antes de ser ofertada de novo.
export type SpotStatus = 'free' | 'reserved' | 'confirming' | 'occupied' | 'cooldown';

export interface Spot {
  id: string;          // tipo "A-01"
  sector: string;      // A, B ou C
  num: number;
  dist: number;        // o quao longe ta da cancela (menor = mais perto)
  status: SpotStatus;
  since: number;       // quando mudou de estado pela ultima vez
  ticketId?: string;   // qual ticket pegou essa vaga
  placa?: string;      // placa do carro q ta na vaga (a camera/LPR le)
  cooldownEndsAt?: number;
  confirmEndsAt?: number; // quando a ocupacao vai ser confirmada (regra dos 10s)
  available?: boolean; // livre e com leitura física recente e válida
  sensorOnline?: boolean;
  sensorError?: string;
}

export interface LogLine {
  ts: number;
  src: 'MQTT' | 'BACKEND' | 'API' | 'SIM';
  msg: string;
  warn?: boolean;
}

export interface Voucher {
  ticket: string;
  vaga: string;
  setor: string;
  placa: string;
  emitidoEm: string;
  reservaExpiraEm?: string | null;
}

// a vida do ticket: reservado (a caminho) -> estacionado -> saiu.
// 'aguardando' = a vaga dele foi tomada e nao tinha nenhuma livre; ele recebe
// a proxima que liberar.
export type TicketStatus = 'reservado' | 'estacionado' | 'aguardando' | 'saiu' | 'expirado';

// um acontecimento na vida do ticket (e a linha do tempo do app do motorista)
export interface TicketEvent {
  ts: number;
  tipo: 'emitido' | 'estacionado' | 'realocado' | 'aguardando' | 'saida' | 'expirado';
  msg: string;
  vaga?: string;
}

// o que o app do motorista mostra. tudo isso e empurrado por websocket
// (evento 'ticket-update') toda vez que algo muda pra esse ticket
export interface DriverView {
  ticket: string;
  placa: string;
  setor: string | null;        // setor da vaga atual
  vaga: string | null;         // a vaga que o motorista deve usar AGORA (null = aguardando)
  vagaOriginal: string;        // a que saiu impressa no ticket
  vagaStatus: SpotStatus | null; // estado atual da vaga dele (pra mostrar "confirmando" etc)
  status: TicketStatus;
  realocacoes: number;         // quantas vezes a vaga dele mudou
  eventos: TicketEvent[];      // mais recente primeiro
  emitidoEm: string;
  atualizadoEm: string;
  reservaExpiraEm: string | null;
  confirmacaoAte: string | null;
  estacionadoEm: string | null;
  encerradoEm: string | null;
  duracaoSegundos: number;
  leituraValida: boolean;
}

// aviso de que um ticket ganhou vaga nova (o painel e a simulacao escutam)
export interface ReassignEvent {
  ticket: string;
  placa: string;
  de: string | null;   // a vaga que ele perdeu (null se estava aguardando)
  para: string | null; // a nova (null = entrou na fila de espera)
  motivo: string;
}

// Resumo do ticket para o painel e o aplicativo.
export interface TicketSummary {
  ticket: string;
  placa: string;
  vaga: string;
  status: TicketStatus;
  realocado: boolean;
}

export type SimProfile = 'calmo' | 'normal' | 'pico';

export interface SimStatus {
  running: boolean;
  profile: SimProfile;
  ativos: number;     // carros no patio agora (parados ou a caminho)
  chegadas: number;   // quantos chegaram desde que ligou
  rejeitados: number; // quantos voltaram pq tava lotado
  desdeMs: number;    // ha quanto tempo ta rodando (ms)
}
