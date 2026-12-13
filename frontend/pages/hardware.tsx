import { useEffect, useState } from 'react';
import { API, getSocket } from '../lib/socket';

export default function Hardware() {
  const [status, setStatus] = useState<any>(null);
  const [readings, setReadings] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [backup, setBackup] = useState('');
  useEffect(() => {
    let active = true;
    let revision = 0, refreshQueued: ReturnType<typeof setTimeout> | undefined;
    const refresh = async () => {
      const started = revision;
      try {
        const [state, raw, history] = await Promise.all(['/hardware', '/hardware/leituras', '/historico'].map(p => fetch(`${API}/api${p}`).then(r => { if (!r.ok) throw Error('Servidor indisponível'); return r.json(); })));
        if (active) { if (started === revision) setStatus(state); setReadings(raw); setEvents(history); setError(''); }
      } catch (e) { if (active) setError(String(e)); }
    };
    void refresh();
    const timer = setInterval(refresh, 5000);
    const socket = getSocket();
    const receive = (s: any) => {
      revision++; setStatus(s);
      if (!refreshQueued) refreshQueued = setTimeout(() => { refreshQueued = undefined; void refresh(); }, 100);
    };
    const connect = () => { socket.emit('sync-operator'); void refresh(); };
    socket.on('hardware', receive);
    socket.on('connect', connect);
    if (socket.connected) connect();
    return () => { active = false; clearInterval(timer); clearTimeout(refreshQueued); socket.off('hardware', receive); socket.off('connect', connect); };
  }, []);
  async function createBackup() {
    setBackup('Criando backup...');
    try {
      const r = await fetch(`${API}/api/banco/backup`, { method: 'POST' });
      const data = await r.json();
      setBackup(r.ok ? `Backup salvo no servidor: ${data.arquivo}` : data.message || 'Falha ao criar backup');
    } catch { setBackup('Servidor indisponível'); }
  }
  return <main className="wrap hardware-page">
    <style jsx>{`
      .hardware-page p { margin: 8px 0; line-height: 1.5; }
      .hardware-page h1 { font-size: 26px; }
      .hardware-page .panel { margin-bottom: 16px; }
      .hardware-page article h3 { font-size: 20px; margin-bottom: 12px; }
      .hardware-page input { background: var(--bg); color: var(--text); border: 1px solid var(--line); padding: 9px; border-radius: 5px; max-width: 100%; }
      .hardware-page table { width: 100%; border-collapse: collapse; font-size: 13px; }
      .hardware-page th, .hardware-page td { text-align: left; vertical-align: top; padding: 10px; border-bottom: 1px solid var(--line); }
      .hardware-page th:first-child { min-width: 100px; }
    `}</style>
    <header><div className="brand"><h1>Integração do protótipo</h1><p>Sensores, câmeras e armazenamento</p></div><a className="navlink" href="/">Voltar ao painel →</a></header>
    {error && <p role="alert">{error}</p>}
    <p>Modo: <b>{status?.mode ?? 'conectando'}</b> · Banco: SQLite · Confirmação: {status?.occupancyConfirmSeconds ?? '—'} s · Vacância: {status?.vacancyConfirmSeconds ?? '—'} s</p>
    <section className="panel"><div className="panel-h"><h2>Nós de sensoriamento</h2></div><div className="panel-b">
      <p>Vagas sem leitura válida e recente ficam indisponíveis para novas reservas. Uma falha não é interpretada como vaga vazia.</p>
      <div style={{display:'flex', flexWrap:'wrap', gap:16}}>{status?.sensors?.map((d: any) => <article key={d.spotId} style={{border:'1px solid var(--line)', borderRadius:8, padding:16, minWidth:200, flex:1}}>
        <h3>{d.spotId}</h3><p style={{color:d.ready ? 'var(--green)' : 'var(--red)'}}>{d.ready ? 'Leitura disponível' : 'Aguardando / indisponível'}</p>
        <p>Sensor: <b>{!d.ready ? 'Sem leitura válida' : d.status === 'vacant' ? 'Sem presença (vacant)' : 'Presença detectada (occupied)'}</b></p>
        <p>{d.deviceId ?? `esp32-${d.spotId}`}</p><p>Distância: {d.distanceCm != null ? `${d.distanceCm.toFixed(1)} cm` : '—'}</p>
        <p>Wi-Fi: {d.rssi != null ? `${d.rssi} dBm` : '—'} · Limite: {d.thresholdCm != null ? `${d.thresholdCm} cm` : '—'}</p>
        <p>Tempo ligado: {d.uptimeMs != null ? `${Math.floor(d.uptimeMs / 1000)} s` : '—'} · Mensagem: {d.seq ?? '—'}</p>
        <p>Última mensagem: {d.lastSeen ? new Date(d.lastSeen).toLocaleTimeString('pt-BR') : 'não recebida'}</p><p>{d.error}</p>
      </article>)}</div>
    </div></section>
    <section className="panel"><div className="panel-h"><h2>Pontos de leitura de placas</h2></div><div className="panel-b">
      <p>O ponto precisa estar configurado no leitor ou nas regiões da câmera. Conexão ativa não comprova acurácia do OCR.</p>
      {status?.cameras?.map((d: any) => <p key={d.local}><b>{d.local}</b>: {d.online ? 'leitor comunicando' : d.lastSeen ? 'sem comunicação' : 'leitor não iniciado neste ponto'} {d.error && `· ${d.error}`}</p>)}
    </div></section>
    <section className="panel"><div className="panel-h"><h2>Banco de dados e backup</h2></div><div className="panel-b">
      <p>Tickets, vagas, fila e estado de recuperação são persistidos no servidor. O histórico de eventos e as últimas 10.000 mensagens aceitas ficam disponíveis para inspeção.</p>
      <p>Backup autorizado pela sessao local da operacao.</p>
      <button className="btn" onClick={createBackup}>Criar backup consistente</button><p role="status">{backup}</p>
    </div></section>
    <section className="panel"><div className="panel-h"><h2>Últimas mensagens recebidas</h2></div><div className="panel-b"><div style={{overflowX:'auto'}}><table><thead><tr><th>Horário</th><th>Dispositivo</th><th>Mensagem</th></tr></thead><tbody>
      {readings.slice(0,30).map(r => <tr key={r.id}><td>{new Date(r.receivedAt).toLocaleTimeString('pt-BR')}</td><td>{r.deviceId}</td><td><code style={{overflowWrap:'anywhere'}}>{r.payload}</code></td></tr>)}
    </tbody></table></div>{!readings.length && <p>Aguardando a primeira mensagem aceita de um dispositivo.</p>}</div></section>
    <section className="panel"><div className="panel-h"><h2>Histórico operacional</h2></div><div className="panel-b">{!events.length && <p>Nenhum evento operacional registrado neste banco.</p>}{events.slice(0,30).map(r => <p key={r.id}>{r.createdAt} UTC · {r.spotId} · {r.eventType} · {r.ticketId ?? 'sem ticket'}</p>)}</div></section>
  </main>;
}
