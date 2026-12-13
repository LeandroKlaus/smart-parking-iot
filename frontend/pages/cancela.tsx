import { useEffect, useState } from 'react';
import { API, getSocket } from '../lib/socket';
import TicketQr from '../components/TicketQr';

// Tela da cancela fisica — pra rodar num segundo monitor.
// Aperta o botao, chama a API, recebe a vaga e "imprime" o voucher. O voucher
// traz o link do app do motorista, que mostra a vaga dele em tempo real.
export default function Cancela() {
  const [voucher, setVoucher] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [placa, setPlaca] = useState('');
  const [physical, setPhysical] = useState(true);
  const [spots, setSpots] = useState<any[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  async function abrirTicket(ticket: string) {
    try {
      const v = await fetch(`${API}/api/app/${encodeURIComponent(ticket)}`).then(r => r.json());
      if (v.erro) throw Error();
      setVoucher({ ticket: v.ticket, placa: v.placa, vaga: v.vagaOriginal, setor: v.vagaOriginal.split('-')[0], emitidoEm: v.emitidoEm });
      setErro('');
    } catch { setErro('Nao foi possivel recuperar este ticket. Confira o codigo e a conexao.'); }
  }
  useEffect(() => {
    fetch(`${API}/api/config`).then(r => r.json()).then(r => setPhysical(r.mode === 'hardware')).catch(() => {});
    const socket = getSocket();
    const receive = (v: any) => { setVoucher(v); setErro(''); setRecent(prev => [v, ...prev.filter(x => x.ticket !== v.ticket)].slice(0, 12)); };
    const onState = (s: any[]) => setSpots(s);
    const onTickets = (list: any[]) => setRecent(list || []);
    socket.on('ticket', receive);
    socket.on('state', onState); socket.on('tickets', onTickets);
    const connect = () => socket.emit('sync-operator');
    socket.on('connect', connect);
    if (socket.connected) connect();
    fetch(`${API}/api/spots`).then(r => r.json()).then(setSpots).catch(() => {});
    fetch(`${API}/api/tickets`).then(r => r.json()).then(setRecent).catch(() => {});
    const code = new URLSearchParams(window.location.search).get('ticket');
    if (code) abrirTicket(code);
    return () => { socket.off('ticket', receive); socket.off('state', onState); socket.off('tickets', onTickets); socket.off('connect', connect); };
  }, []);

  async function retirar() {
    setLoading(true); setErro('');
    try {
      const query = placa ? `?placa=${encodeURIComponent(placa)}` : '';
      const r = await fetch(`${API}/api/vagas/proxima-disponivel${query}`).then((x) => x.json());
      if (r && r.vaga) setVoucher(r);
      else { setErro(r.message || 'Nenhuma vaga disponível: confira reservas, vacância e leituras dos sensores no diagnóstico.'); }
    } catch {
      setErro('Falha ao contatar o servidor');
    } finally { setLoading(false); }
  }
  const available = spots.filter(s => s.available ?? s.status === 'free').length;
  const missing = physical && spots.some(s => !s.sensorOnline);

  return (
    <div className="gate-screen">
      <h1 style={{ fontSize: '1.4rem' }}>Cancela de Entrada</h1>
      <div className="tag" style={{ color: 'var(--muted)', marginTop: 6 }}>Smart Parking · Shopping Manaus</div>
      <p><a className="navlink" href="/roteiro">Como demonstrar o fluxo completo →</a></p>

      <p>{physical ? 'Informe a placa para emitir o ticket. Se houver leitor configurado na entrada, o ticket aparece automaticamente.' : 'Ambiente de simulação.'}</p>
      <p role="status">Vagas disponiveis agora: <b>{available}</b>.</p>
      {missing && <p className="gate-help">Ha sensores sem leitura valida. Confira <a href="/hardware">Dispositivos</a>; ausencia de leitura nao comprova lotacao.</p>}
      <label>Placa do veículo <input aria-label="Placa do veículo" value={placa} onChange={e => setPlaca(e.target.value.toUpperCase())} maxLength={8} placeholder="ABC1D23" /></label>
      <button className="big-btn" onClick={retirar} disabled={loading || available === 0 || (physical && !/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa.replace(/[^A-Z0-9]/g, '')))}>
        {loading ? 'Processando...' : 'RETIRAR TICKET'}
      </button>

      {erro && <div style={{ color: 'var(--red)', fontFamily: 'var(--mono)' }}>{erro}</div>}

      {voucher && (
        <>
          <div className="voucher print-ticket" style={{ maxWidth: 360, margin: '0 auto', textAlign: 'left' }}>
            <div className="vh">SMART PARKING - SHOPPING MANAUS</div>
            <div className="vspot"><div className="lbl">VAGA NA EMISSAO DO TICKET</div><div className="big">{voucher.vaga}</div></div>
            <div className="meta"><span>Setor {voucher.setor}</span><span>{voucher.ticket}</span></div>
            <div className="meta"><span>Placa</span><span>{voucher.placa}</span></div>
            <div className="meta"><span>Entrada</span><span>{new Date(voucher.emitidoEm).toLocaleTimeString('pt-BR')}</span></div>
            <TicketQr ticket={voucher.ticket} />
            <a className="vlink" href={`/app?ticket=${voucher.ticket}`} target="_blank" rel="noreferrer">Acompanhe sua vaga em tempo real no app →</a>
          </div>
          <div style={{ marginTop: 16 }}>
            <button className="btn" onClick={() => window.print()}>Imprimir ticket / salvar PDF</button>{' '}
            <a className="navlink" href={`/app?ticket=${voucher.ticket}`} target="_blank" rel="noreferrer">Abrir o app do motorista deste ticket →</a>
          </div>
        </>
      )}

      {recent.length > 0 && <div className="gate-recent"><label>Reabrir ticket ja emitido
        <select value="" onChange={e => e.target.value && abrirTicket(e.target.value)}>
          <option value="">Selecione o ticket para ver seu QR Code</option>
          {recent.map(v => <option key={v.ticket} value={v.ticket}>{v.placa} · {v.ticket}</option>)}
        </select></label></div>}

      <div style={{ marginTop: 30 }}><a className="navlink" href="/">← Voltar ao painel</a></div>
    </div>
  );
}
