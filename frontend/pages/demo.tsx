import { useEffect, useState } from 'react';
import { API, getSocket } from '../lib/socket';

interface Voucher { ticket: string; placa: string; vaga: string; }
interface Demo { running: boolean; stage: number; message: string; tickets: Voucher[]; error: boolean; }
interface Spot { id: string; status: string; confirmEndsAt?: number; cooldownEndsAt?: number; }
interface Driver { ticket: string; vaga: string | null; status: string; eventos: { msg: string; ts: number }[]; }
const steps = ['Tickets na entrada', 'Falso positivo', 'Vaga tomada', 'Realocação', 'Estacionamento', 'Saída', 'Histórico', 'Vagas livres'];
const labels: Record<string, string> = { free: 'Livre', reserved: 'Reservada', confirming: 'Confirmando', occupied: 'Ocupada', cooldown: 'Aguardando liberação' };

export default function DemoPage() {
  const [demo, setDemo] = useState<Demo | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [drivers, setDrivers] = useState<Record<string, Driver>>({});
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const [report, setReport] = useState<any>(null);
  const [physical, setPhysical] = useState(true);

  useEffect(() => {
    fetch(`${API}/api/config`).then(r => r.json()).then(r => setPhysical(r.mode === 'hardware')).catch(() => {});
    let live = true;
    const socket = getSocket();
    const load = async () => {
      try {
        const results = await Promise.all(['/api/demo/status', '/api/spots', '/api/relatorios/ocupacao'].map(async (path) => {
          const response = await fetch(API + path);
          if (!response.ok) throw new Error('Servidor indisponível');
          return response.json();
        }));
        if (!live) return;
        const state: Demo = results[0];
        setDemo(state); setSpots(results[1]); setReport(results[2]);
        setError('');
        const views = await Promise.all(state.tickets.map(async (ticket) => fetch(`${API}/api/app/${ticket.ticket}`).then((r) => r.json())));
        if (live) setDrivers(Object.fromEntries(views.map((view) => [view.ticket, view])));
      } catch { if (live) setError('Não foi possível consultar o backend. Execute iniciar-demo.ps1 e tente novamente.'); }
    };
    const onConnect = () => { setConnected(true); void load(); };
    const onDisconnect = () => setConnected(false);
    const onDemo = (state: Demo) => setDemo(state);
    const onState = (state: Spot[]) => setSpots(state);
    socket.on('connect', onConnect); socket.on('disconnect', onDisconnect);
    socket.on('demo', onDemo); socket.on('state', onState);
    setConnected(socket.connected);
    void load();
    // Também recupera o roteiro ao recarregar a página ou perder uma mensagem.
    const poll = setInterval(load, 1200);
    const clock = setInterval(() => setNow(Date.now()), 250);
    return () => { live = false; clearInterval(poll); clearInterval(clock); socket.off('connect', onConnect); socket.off('disconnect', onDisconnect); socket.off('demo', onDemo); socket.off('state', onState); };
  }, []);

  async function action(command: 'start' | 'stop') {
    setBusy(true); setError('');
    try {
      const response = await fetch(`${API}/api/demo/${command}`, { method: 'POST' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Falha ao executar demonstração');
      setDemo(body);
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão'); }
    finally { setBusy(false); }
  }

  if (physical) return <main className="wrap"><h1>Operação com hardware</h1><p>O roteiro de simulação está desativado nesta operação.</p><a className="navlink" href="/hardware">Abrir diagnóstico dos dispositivos →</a></main>;
  return (
    <main className="demo-page">
      <header>
        <div><div className="eyebrow">SMART PARKING · GESTÃO INTELIGENTE</div><h1>Central de Operações</h1><div className="notice">Ambiente de demonstração</div></div>
        <a className="navlink" href="/" target="_blank" rel="noreferrer">Abrir painel completo ↗</a>
      </header>
      <p className="intro">Toda a jornada do estacionamento em uma única visão: entrada, distribuição de vagas, orientação ao motorista e liberação das vagas.</p>
      <div className="demo-actions">
        <button className="big-btn" disabled={!demo || busy || demo.running} onClick={() => action('start')}>Iniciar demonstração</button>
        <button className="btn" disabled={!demo?.running || busy} onClick={() => action('stop')}>Encerrar demonstração</button>
        <span>{connected ? '● Conectado ao vivo' : '○ Reconectando ao servidor'}</span>
      </div>
      <p className="notice">Uma experiência completa em aproximadamente um minuto. Ao iniciar, os tickets e as reservas da sessão são reiniciados; o histórico é mantido.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <ol className="steps">{steps.map((step, i) => <li key={step} className={demo && demo.stage === i + 1 ? 'current' : demo && demo.stage > i + 1 ? 'done' : ''}><span>{i + 1}</span>{step}</li>)}</ol>
      <section className={'status-box' + (demo?.error ? ' error' : '')} aria-live="polite"><b>{demo?.running ? 'EM ANDAMENTO' : demo?.stage === 8 ? 'CONCLUÍDO' : 'PRONTO'}</b><p>{demo?.message || 'Conectando ao backend…'}</p></section>
      <div className="demo-grid">
        <section className="demo-card"><h2>Vagas acompanhadas</h2>
          <div className="demo-spots">{spots.filter((s) => ['A-01', 'A-02', 'A-03'].includes(s.id)).map((spot) => {
            const ends = spot.confirmEndsAt ?? spot.cooldownEndsAt;
            return <div key={spot.id} className={'demo-spot ' + spot.status}><strong>{spot.id}</strong><span>{labels[spot.status]}</span>{ends && <small>{Math.max(0, Math.ceil((ends - now) / 1000))} s</small>}</div>;
          })}</div>
          <p>36 vagas distribuídas em três setores. Acompanhe a jornada dos dois motoristas em destaque.</p>
        </section>
        <section className="demo-card"><h2>Histórico operacional</h2><p>Falsos positivos registrados: <b>{report?.falsosPositivos ?? '—'}</b></p><p>Realocações registradas: <b>{report?.realocacoes ?? '—'}</b></p><p>Histórico acumulado de reservas, ocupações, saídas e realocações. Neste ambiente, presença e placas são simuladas; os sensores físicos usam o mesmo núcleo de regras.</p></section>
      </div>
      <div className="demo-grid">{demo?.tickets.map((ticket, i) => {
        const view = drivers[ticket.ticket];
        return <section key={ticket.ticket} className="demo-card"><div className="eyebrow">MOTORISTA {i + 1}</div><h2>{ticket.placa}</h2><p>{ticket.ticket} · reserva original: {ticket.vaga}</p><div className="assigned">{view?.vaga || '—'}</div><p>Status: <b>{view?.status || 'reservado'}</b></p><div className="links"><a className="navlink" href={`/app?ticket=${ticket.ticket}`} target="_blank" rel="noreferrer">App deste motorista ↗</a></div><ul className="events">{view?.eventos.slice(0, 5).map((event, j) => <li key={j}>{event.msg}</li>)}</ul></section>;
      })}</div>
      <style jsx>{`
        .demo-page{max-width:1200px;margin:auto;padding:24px;color:var(--text)}
        h1{font-size:clamp(24px,4vw,38px);margin-top:8px}h2{font-size:20px;margin-bottom:12px}
        .eyebrow{font-size:11px;letter-spacing:2px;color:var(--green)}.intro{max-width:850px;font-size:17px;line-height:1.6;color:var(--muted)}
        .demo-actions{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:24px 0 12px}.demo-actions .big-btn{margin:0;font-size:16px;padding:16px 22px;width:auto;background:var(--action-bg);color:var(--action-text);border:1px solid var(--green);border-radius:5px;font-weight:700;cursor:pointer}.demo-actions .big-btn:disabled{opacity:.45;cursor:default}.demo-actions .btn{flex:0 0 auto}.demo-actions span{font-size:12px;color:var(--green)}
        .notice{font-size:12px;color:var(--muted);line-height:1.6}.steps{list-style:none;display:grid;grid-template-columns:repeat(8,1fr);gap:8px;margin:28px 0}.steps li{font-size:12px;color:var(--muted);padding:12px 8px;border-top:3px solid var(--line)}.steps span{display:block;margin-bottom:8px}.steps .current{border-color:var(--green);color:var(--green);background:var(--green-bg)}.steps .done{border-color:var(--blue)}
        .status-box{background:var(--panel);padding:20px;border:1px solid var(--line);border-left:4px solid var(--green);margin-bottom:20px}.status-box b{font-size:11px;letter-spacing:2px;color:var(--green)}.status-box p{margin-top:8px;font-size:18px;line-height:1.5}
        .demo-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:18px}.demo-card{background:var(--panel);border:1px solid var(--line);padding:22px;border-radius:8px}.demo-card p{color:var(--muted);font-size:13px;line-height:1.7}.demo-spots{display:flex;gap:12px;margin-bottom:12px}.demo-spot{display:flex;flex:1;flex-direction:column;gap:10px;padding:15px;border:1px solid var(--green);background:var(--green-bg);border-radius:6px}.demo-spot strong{font-size:25px}.demo-spot span,.demo-spot small{font-size:12px}.demo-spot.reserved{border-color:var(--amber);background:var(--amber-bg)}.demo-spot.confirming{border-color:var(--conf);background:var(--conf-bg)}.demo-spot.occupied{border-color:var(--red);background:var(--red-bg)}.demo-spot.cooldown{border-color:var(--cool);background:var(--cool-bg)}.assigned{font-size:48px;font-weight:700;color:var(--green);margin:14px 0}.links{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}.events{padding-left:18px;font-size:13px;line-height:1.7;color:var(--muted)}.error{color:var(--red)}
        @media(max-width:760px){.demo-grid{grid-template-columns:1fr}.steps{grid-template-columns:repeat(4,1fr)}.demo-page{padding:16px}.demo-spots{flex-wrap:wrap}}
      `}</style>
    </main>
  );
}
