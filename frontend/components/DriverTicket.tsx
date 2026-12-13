import { useEffect, useRef, useState } from 'react';
import { API, DRIVER_API, getSocket } from '../lib/socket';
import { driverAlert } from '../lib/driver-alert';

interface View {
  ticket: string; placa: string; vaga: string | null; setor: string | null;
  status: string; vagaStatus: string | null; realocacoes: number; leituraValida: boolean;
  emitidoEm: string; atualizadoEm: string; reservaExpiraEm: string | null;
  confirmacaoAte: string | null; estacionadoEm: string | null; encerradoEm: string | null;
  eventos: {ts: number; tipo: string; msg: string}[]; erro?: string;
}
function duration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
}
function remaining(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export default function DriverTicket() {
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState(Date.now());
  const previous = useRef<View | null>(null), clockOffset = useRef(0);
  const [notice, setNotice] = useState<{title: string; message: string} | null>(null);
  const audio = useRef<AudioContext | null>(null), sound = useRef(false);
  const [soundEnabled, setSoundEnabled] = useState(false), [soundMessage, setSoundMessage] = useState('');
  function beep() {
    const ctx = audio.current;
    if (!sound.current || !ctx || ctx.state !== 'running') return;
    [0, .25].forEach(delay => {
      const oscillator = ctx.createOscillator(), gain = ctx.createGain();
      oscillator.frequency.value = 880; gain.gain.value = .12;
      oscillator.connect(gain); gain.connect(ctx.destination);
      oscillator.start(ctx.currentTime + delay); oscillator.stop(ctx.currentTime + delay + .15);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    });
  }
  async function activateSound() {
    try {
      const Audio = window.AudioContext || (window as any).webkitAudioContext;
      if (!audio.current) audio.current = new Audio();
      await audio.current!.resume();
      if (audio.current!.state !== 'running') throw Error();
      sound.current = true; setSoundEnabled(true); setSoundMessage('Som ativado. Mantenha esta pagina aberta.'); beep();
    } catch { setSoundMessage('Som indisponivel neste navegador. Os avisos visuais continuam ativos.'); }
  }
  useEffect(() => {
    const query = new URLSearchParams(window.location.search), ticket = query.get('ticket'), token = query.get('token');
    if (!ticket) { setError('Abra o link do QR Code emitido na cancela para acompanhar seu ticket.'); return; }
    const socket = getSocket(), controller = new AbortController();
    const update = (v: View) => {
      if (v.ticket !== ticket) return;
      if (v.erro) { setError('Ticket indisponivel. Confira o QR recebido na cancela.'); return; }
      clockOffset.current = Date.parse(v.atualizadoEm) - Date.now();
      const alert = driverAlert(previous.current, v);
      if (alert) { setNotice(alert); beep(); }
      previous.current = v; setView(v); setError('');
    };
    const connect = () => { setConnected(true); socket.emit('watch-ticket', ticket); };
    const disconnect = () => setConnected(false);
    const failure = () => { setConnected(false); if (!previous.current) setError('Nao foi possivel conectar. Abra o QR completo e confira o Wi-Fi.'); };
    socket.on('connect', connect); socket.on('disconnect', disconnect);
    socket.on('connect_error', failure); socket.on('ticket-update', update);
    if (socket.connected) connect();
    const url = token ? `${DRIVER_API}/api/driver/${encodeURIComponent(ticket)}?token=${encodeURIComponent(token)}` : `${API}/api/app/${encodeURIComponent(ticket)}`;
    fetch(url, {signal: controller.signal}).then(async r => {
      if (!r.ok) throw Error('Link invalido ou sem permissao. Abra o QR completo recebido na cancela.');
      update(await r.json());
    }).catch(e => { if (e.name !== 'AbortError' && !previous.current) setError(e.message); });
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => {
      controller.abort(); clearInterval(timer);
      socket.off('connect', connect); socket.off('disconnect', disconnect); socket.off('connect_error', failure); socket.off('ticket-update', update);
      socket.emit('unwatch-ticket', ticket); audio.current?.close().catch(() => {});
    };
  }, []);
  const closed = view && ['saiu', 'expirado'].includes(view.status);
  const time = now + clockOffset.current;
  const seconds = view ? ((view.encerradoEm ? Date.parse(view.encerradoEm) : time) - Date.parse(view.emitidoEm)) / 1000 : 0;
  const deadline = view?.reservaExpiraEm ? (Date.parse(view.reservaExpiraEm) - time) / 1000 : 0;
  const label = !view ? '' : view.status === 'expirado' ? 'Ticket expirado' : view.status === 'saiu' ? 'Saida registrada' : view.status === 'estacionado' ? 'Estacionado' : view.status === 'aguardando' ? 'Aguardando nova vaga' : view.vagaStatus === 'occupied' ? 'Presenca detectada; aguardando leitura da placa' : view.vagaStatus === 'confirming' ? 'Confirmando estacionamento' : 'Siga para sua vaga';
  return <main className="app-screen driver-only">
    <header className="app-top"><div><h1>Smart Parking</h1><p className="tag">Seu ticket · acompanhamento da sua vaga</p></div>
      <span className="app-conn"><span className={'dot' + (connected ? '' : ' off')}></span>{connected ? 'ao vivo' : 'reconectando'}</span>
    </header>
    {error && <div className="app-card" role="alert">{error}</div>}
    {!view && !error && <p role="status">Carregando seu ticket...</p>}
    {view && <>
      {notice && <div className="driver-notice" role="alert" aria-live="assertive"><strong>{notice.title}</strong><p>{notice.message}</p><button className="btn" onClick={() => setNotice(null)}>Entendi</button></div>}
      <section className="app-card"><div className="app-plate"><div className="plate"><span className="plate-br">BRASIL</span><span className="plate-n">{view.placa}</span></div><span className="visor-ticket">{view.ticket}</span></div>
        <div className={'app-spot' + (closed ? ' done' : view.status === 'aguardando' ? ' waiting' : '')}>
          <p className="slbl">{view.status === 'saiu' ? 'Ultima vaga' : view.status === 'expirado' ? 'Reserva encerrada' : 'Sua vaga atual'}</p>
          <div className="big">{view.status === 'expirado' ? 'Expirado' : view.vaga ?? 'Aguardando vaga'}</div>
          <div className="sec">{view.setor && `Setor ${view.setor}`}</div><p className="app-status">{label}</p>
        </div>
        {!closed && !view.estacionadoEm && view.reservaExpiraEm && <div className="ticket-countdown" role="timer" aria-label="Prazo para estacionar">
          <span>Tempo restante para estacionar</span><strong>{remaining(deadline)}</strong>
          <p>{deadline <= 0 && view.confirmacaoAte ? 'Chegada detectada dentro do prazo. Concluindo a confirmacao.' : deadline <= 0 ? 'Conferindo encerramento da reserva...' : 'Estacione dentro do prazo para manter seu ticket ativo.'}</p>
        </div>}
        <div className="ticket-elapsed"><span>{closed ? 'Duracao total do ticket' : 'Tempo desde a emissao'}</span><strong role="timer" aria-label="Duracao do ticket">{duration(seconds)}</strong></div>
        <p className="ticket-time">Emitido: {new Date(view.emitidoEm).toLocaleString('pt-BR')}</p>
        {view.estacionadoEm && <p className="ticket-time">Estacionamento confirmado: {new Date(view.estacionadoEm).toLocaleTimeString('pt-BR')}</p>}
        {view.encerradoEm && <p className="ticket-time">Encerrado: {new Date(view.encerradoEm).toLocaleString('pt-BR')}</p>}
        {view.status === 'expirado' && <p role="status">Voce nao concluiu o estacionamento dentro do prazo. A reserva foi cancelada.</p>}
        {!closed && !view.leituraValida && <p role="status">Leitura da vaga temporariamente indisponivel. Acompanhe as atualizacoes.</p>}
      </section>
      {!closed && <section className="app-card alert-controls"><button className="btn" onClick={activateSound}>{soundEnabled ? 'Som ativado · testar novamente' : 'Ativar som dos alertas'}</button>
        <p role="status">{soundMessage || 'Ative o som para ouvir os avisos de realocacao e expiracao.'}</p>
        <small>Mantenha esta pagina aberta e conectada. O aviso visual funciona sem som.</small></section>}
      <section className="app-card"><h2 className="lbl">Historico do seu ticket</h2><div className="timeline">
        {view.eventos.map((e, index) => <div className={'tl ' + e.tipo} key={index}><span className="t">{new Date(e.ts).toLocaleTimeString('pt-BR')}</span><span className="m">{e.msg}</span></div>)}
      </div></section>
    </>}
    <p className="app-foot">Acesso individual ao seu ticket. A vaga vigente aparece aqui em tempo real.</p>
  </main>;
}
