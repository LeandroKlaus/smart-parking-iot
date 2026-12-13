import { useEffect, useState } from 'react';
import { getSocket, API } from '../lib/socket';

type SpotStatus = 'free' | 'reserved' | 'confirming' | 'occupied' | 'cooldown';
interface Spot { id: string; sector: string; num: number; dist: number; status: SpotStatus; since: number; ticketId?: string; placa?: string; cooldownEndsAt?: number; confirmEndsAt?: number; available?: boolean; sensorOnline?: boolean; }
interface LogLine { ts: number; src: string; msg: string; warn?: boolean; }
interface Voucher { ticket: string; vaga: string; setor: string; placa: string; emitidoEm: string; }
// o cenario "estacionou na vaga de outro": o backend responde na hora, e o
// desfecho (quem foi realocado pra onde) chega depois pelo websocket
interface Incident { offenderTicket: string; offenderPlaca: string; wrongSpot: string; victimTicket: string; victimPlaca: string; confirmaEmSeg: number; resolvido?: boolean; victimNewSpot?: string | null; }
interface Realoc { ticket: string; placa: string; de: string | null; para: string | null; motivo: string; ts: number; }
type SimProfile = 'calmo' | 'normal' | 'pico';
interface SimStatus { running: boolean; profile: SimProfile; ativos: number; chegadas: number; rejeitados: number; desdeMs: number; }

const SECTORS = [
  { id: 'A', name: 'proximo a entrada' },
  { id: 'B', name: 'setor central' },
  { id: 'C', name: 'setor periferico' },
];

const PROFILE_LABEL: Record<SimProfile, string> = { calmo: 'Calmo', normal: 'Normal', pico: 'Horario de pico' };

function pad2(n: number) { return String(n).padStart(2, '0'); }
function hhmmss(ts: number) { const d = new Date(ts); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; }

export default function Dashboard() {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [sim, setSim] = useState<SimStatus | null>(null);
  const [profile, setProfile] = useState<SimProfile>('normal');
  const [incident, setIncident] = useState<Incident | null>(null);
  const [realocs, setRealocs] = useState<Realoc[]>([]);
  const [connected, setConnected] = useState(false);
  const [clock, setClock] = useState('--:--:--');
  const [now, setNow] = useState(Date.now());
  const [physical, setPhysical] = useState(true);
  const [hardware, setHardware] = useState<any>(null);

  useEffect(() => {
    const socket = getSocket();
    let active = true, revision = 0;
    const controller = new AbortController();
    const refresh = async () => {
      const started = revision;
      try {
        const [state, config] = await Promise.all(['/spots', '/config'].map(async route => {
          const response = await fetch(`${API}/api${route}`, { signal: controller.signal, cache: 'no-store' });
          if (!response.ok) throw Error('Servidor indisponivel');
          return response.json();
        }));
        if (active && started === revision) { setSpots(state); setHardware(config); setPhysical(config.mode === 'hardware'); }
      } catch {}
    };
    const receiveState = (state: Spot[]) => { revision++; setSpots(state); };
    const receiveHardware = (config: any) => { revision++; setHardware(config); setPhysical(config.mode === 'hardware'); };
    const receiveLog = (line: LogLine) => setLogs(previous => [line, ...previous].slice(0, 160));
    const receiveLogs = (lines: LogLine[]) => setLogs(lines);
    const receiveTickets = (list: Voucher[]) => setVouchers(list || []);
    const receiveTicket = (v: Voucher) => setVouchers(previous => [v, ...previous.filter(x => x.ticket !== v.ticket)].slice(0, 12));
    const receiveSim = (s: SimStatus) => { setSim(s); setProfile(s.profile); };
    const connect = () => { setConnected(true); socket.emit('sync-operator'); };
    const disconnect = () => setConnected(false);
    socket.on('state', receiveState); socket.on('hardware', receiveHardware);
    socket.on('log', receiveLog); socket.on('logs', receiveLogs);
    socket.on('tickets', receiveTickets); socket.on('ticket', receiveTicket); socket.on('sim', receiveSim);
    socket.on('connect', connect); socket.on('disconnect', disconnect); socket.on('connect_error', disconnect);
    setConnected(socket.connected);
    if (socket.connected) connect();
    void refresh();
    const fallback = setInterval(() => { if (!socket.connected) void refresh(); }, 5000);
    // alguem ganhou vaga nova: guarda na lista e, se for a vitima do cenario, fecha o card
    const receiveReassign = (ev: Omit<Realoc, 'ts'>) => {
      setRealocs((prev) => [{ ...ev, ts: Date.now() }, ...prev].slice(0, 8));
      setIncident((prev) => (prev && prev.victimTicket === ev.ticket ? { ...prev, resolvido: true, victimNewSpot: ev.para } : prev));
    };
    socket.on('realocacao', receiveReassign);
    // pega como a simulacao ja ta (vai que o backend ja tava rodando)
    fetch(`${API}/api/sim/status`).then((r) => r.json()).then((s: SimStatus) => { setSim(s); setProfile(s.profile); }).catch(() => {});
    return () => {
      active = false; controller.abort(); clearInterval(fallback);
      socket.off('state', receiveState); socket.off('hardware', receiveHardware);
      socket.off('log', receiveLog); socket.off('logs', receiveLogs);
      socket.off('tickets', receiveTickets); socket.off('ticket', receiveTicket); socket.off('sim', receiveSim);
      socket.off('realocacao', receiveReassign); socket.off('connect', connect);
      socket.off('disconnect', disconnect); socket.off('connect_error', disconnect);
    };
  }, []);

  // relogio + um tick pra ir atualizando as contagens (confirmacao e debounce) na tela
  useEffect(() => {
    const t = setInterval(() => {
      const d = new Date();
      setClock(`${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`);
      setNow(Date.now());
    }, 500);
    return () => clearInterval(t);
  }, []);

  // a simulacao roda no BACKEND; aqui a gente só liga e desliga
  async function startSim(p: SimProfile = profile) {
    await fetch(`${API}/api/sim/start`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile: p }),
    }).catch(() => {});
  }
  async function stopSim() { await fetch(`${API}/api/sim/stop`, { method: 'POST' }).catch(() => {}); }
  async function changeProfile(p: SimProfile) {
    setProfile(p);
    await fetch(`${API}/api/sim/profile`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile: p }),
    }).catch(() => {});
  }

  async function pullTicket() {
    if (physical) { window.location.assign('/cancela'); return; }
    await fetch(`${API}/api/vagas/proxima-disponivel`).catch(() => {});
  }
  async function sensor(spotId: string, status: 'occupied' | 'vacant') {
    await fetch(`${API}/api/sensor/${spotId}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }).catch(() => {});
  }
  async function resetAll() { setIncident(null); setRealocs([]); await fetch(`${API}/api/reset`, { method: 'POST' }).catch(() => {}); }

  // arma o caso do cara que estaciona na vaga reservada de outro (pra mostrar a realocacao)
  async function triggerIncident() {
    const r = await fetch(`${API}/api/sim/incidente`, { method: 'POST' }).then((x) => x.json()).catch(() => null);
    if (r && r.offenderTicket) setIncident(r);
  }

  // clicar numa vaga é tipo o sensor mandando a leitura na mao
  function onSpotClick(s: Spot) {
    if (physical) return;
    if (s.status === 'occupied' || s.status === 'confirming') sensor(s.id, 'vacant');
    else sensor(s.id, 'occupied');
  }

  const running = !!sim?.running;
  const total = spots.length;
  const free = spots.filter((s) => s.available ?? s.status === 'free').length;
  const res = spots.filter((s) => s.status === 'reserved').length;
  const conf = spots.filter((s) => s.status === 'confirming').length;
  const occ = spots.filter((s) => s.status === 'occupied').length;
  const cool = spots.filter((s) => s.status === 'cooldown').length;
  const rate = total ? Math.round(((res + occ + conf) / total) * 100) : 0;

  return (
    <div className="wrap">
      <header>
        <div className="brand">
          <h1>Smart Parking</h1>
          <div className="tag">Painel de operacao — alocacao dinamica de vagas via IoT</div>
        </div>
        <div className="hdr-right">
          <a className="navlink" href="/roteiro">Passo a passo →</a>
          <a className="navlink" href="/hardware">Dispositivos e banco →</a>
          {!physical && <a className="navlink" href="/demo">Demonstração →</a>}
          <a className="navlink" href="/cancela">Cancela →</a>
          <a className="navlink" href="/app">App do motorista →</a>
          <div className="status-pill"><span className={'dot' + (connected ? '' : ' off')}></span> {connected ? 'Backend conectado' : 'Sem conexao'}</div>
          <div className="clock"><span>{clock}</span><small>patio em tempo real</small></div>
        </div>
      </header>

      <div className="stats">
        <div className="stat tot"><div className="k">Total de vagas</div><div className="v">{total}</div></div>
        <div className="stat free"><div className="k">Livres</div><div className="v">{free}</div></div>
        <div className="stat res"><div className="k">Reservadas</div><div className="v">{res}</div></div>
        <div className="stat conf"><div className="k">Confirmando</div><div className="v">{conf}</div></div>
        <div className="stat occ"><div className="k">Ocupadas</div><div className="v">{occ}</div></div>
        <div className="stat cool"><div className="k">Em liberação</div><div className="v">{cool}</div></div>
        <div className="stat rate"><div className="k">Ocupacao</div><div className="v">{rate}%</div></div>
      </div>

      <div className="grid">
        <div className="col">
          <div className="panel">
            <div className="panel-h"><h2>Mapa do pátio</h2><span className="sub">{physical ? 'Sensores físicos · sem leitura válida, a vaga não é ofertada' : 'Clique na vaga para simular uma leitura'}</span></div>
            <div className="panel-b">
              <div className="legend">
                <span><i className="lg" style={{ background: 'var(--green)' }}></i> Livre</span>
                <span><i className="lg" style={{ background: 'var(--amber)' }}></i> Reservada</span>
                <span><i className="lg" style={{ background: 'var(--conf)' }}></i> Confirmando ocupacao (10 s)</span>
                <span><i className="lg" style={{ background: 'var(--red)' }}></i> Ocupada</span>
                <span><i className="lg" style={{ background: 'var(--cool)' }}></i> Debounce (vacancia)</span>
              </div>
              <div className="entrance-mark">Sentido de entrada → vagas mais proximas sao alocadas primeiro</div>
              {SECTORS.filter(sec => spots.some(s => s.sector === sec.id)).map((sec) => {
                const list = spots.filter((s) => s.sector === sec.id);
                const taken = list.filter((s) => s.status === 'occupied' || s.status === 'reserved' || s.status === 'confirming').length;
                return (
                  <div className="sector" key={sec.id}>
                    <div className="sector-h">
                      <div className="name"><b>{sec.id}</b>{sec.name}</div>
                      <div className="occ">{taken}/{list.length}</div>
                    </div>
                    <div className="spots">
                      {list.map((s) => {
                        const sensor = hardware?.sensors?.find((d: any) => d.spotId === s.id);
                        const noReading = physical && !s.sensorOnline;
                        const labels = {free:'Livre', reserved:'Reservada', confirming:'Confirmando presença', occupied:'Ocupada', cooldown:'Confirmando vacância'};
                        const endsAt = s.status === 'cooldown' ? s.cooldownEndsAt : s.status === 'confirming' ? s.confirmEndsAt : undefined;
                        const left = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
                        const title = s.ticketId ? `ticket ${s.ticketId}${s.placa ? ` · placa ${s.placa}` : ''}` : s.placa ? `placa ${s.placa}` : noReading ? 'Sem leitura válida do sensor' : labels[s.status];
                        return (
                          <div key={s.id} data-spot={s.id} className={'spot ' + s.status + (noReading ? ' unavailable' : '')} onClick={() => onSpotClick(s)} title={title} style={physical ? {cursor:'default'} : undefined}>
                            <span className="num">{s.id}</span>
                            <span className="spot-status">{noReading ? 'Sem leitura válida' : labels[s.status]}</span>
                            {physical && sensor?.ready && <span className="sensor-reading">{sensor.status === 'vacant' ? 'Sem presença' : 'Presença detectada'} · {sensor.distanceCm?.toFixed(1)} cm</span>}
                            {endsAt !== undefined && <span className="cd">{left}s</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {!physical && <div className="panel">
            <div className="panel-h">
              <h2>Simulacao do movimento do patio</h2>
              <span className="sub">{running ? `rodando · ${PROFILE_LABEL[profile]}` : 'parada'}</span>
            </div>
            <div className="panel-b">
              <div className="controls">
                <div className="ctl">
                  <label>Trafego automatico</label>
                  <div className="body">
                    <label className="switch">
                      <input type="checkbox" checked={running} onChange={(e) => (e.target.checked ? startSim() : stopSim())} />
                      <span className="track"></span><span>{running ? 'Simulando movimento' : 'Simular movimento'}</span>
                    </label>
                  </div>
                </div>
                <div className="ctl">
                  <label>Intensidade do fluxo</label>
                  <div className="body">
                    <select className="select" value={profile} onChange={(e) => changeProfile(e.target.value as SimProfile)}>
                      <option value="calmo">Calmo</option>
                      <option value="normal">Normal</option>
                      <option value="pico">Horario de pico</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="sim-stats">
                <div className="ss"><span className="k">Carros no patio</span><span className="v">{sim?.ativos ?? 0}</span></div>
                <div className="ss"><span className="k">Chegadas</span><span className="v">{sim?.chegadas ?? 0}</span></div>
                <div className="ss"><span className="k">Recusados (lotado)</span><span className="v">{sim?.rejeitados ?? 0}</span></div>
                <div className="ss"><span className="k">Tempo simulando</span><span className="v">{sim?.running ? Math.floor((sim.desdeMs || 0) / 1000) + 's' : '—'}</span></div>
              </div>

              <div className="controls" style={{ marginTop: 12 }}>
                <div className="ctl">
                  <label>Acoes manuais</label>
                  <div className="body">
                    <button className="btn" onClick={pullTicket}>Emitir ticket</button>
                    <button className="btn" onClick={resetAll}>Resetar patio</button>
                  </div>
                </div>
                <div className="ctl">
                  <label>Cenario: motorista estaciona na vaga de outro</label>
                  <div className="body">
                    <button className="btn warn-btn" onClick={triggerIncident}>Simular vaga tomada (realoca em tempo real)</button>
                  </div>
                </div>
              </div>

              {incident && (
                <div className={'incident' + (incident.resolvido ? ' done' : '')}>
                  <div className="incident-h">
                    {incident.resolvido ? '✓ Ocupacao confirmada — realocacao feita em tempo real' : `⏱ Cenario em andamento — confirmando a ocupacao em ${incident.confirmaEmSeg}s`}
                  </div>
                  <div className="incident-b">
                    Placa <b>{incident.offenderPlaca}</b> (ticket <b>{incident.offenderTicket}</b>) estacionou na vaga <b>{incident.wrongSpot}</b>,
                    reservada para a placa <b>{incident.victimPlaca}</b> (ticket <b>{incident.victimTicket}</b>).{' '}
                    {!incident.resolvido && <>Quando o sensor confirmar a ocupacao, a camera identifica a placa e o sistema atualiza os dois apps.</>}
                    {incident.resolvido && incident.victimNewSpot && <>O app da placa <b>{incident.offenderPlaca}</b> passou a mostrar <b>{incident.wrongSpot}</b> e a placa <b>{incident.victimPlaca}</b> recebeu a vaga <b>{incident.victimNewSpot}</b> no app dela.</>}
                    {incident.resolvido && !incident.victimNewSpot && <>Patio lotado: a placa <b>{incident.victimPlaca}</b> entrou na fila e recebera no app a proxima vaga que liberar.</>}
                  </div>
                  <div className="incident-links">
                    <a className="navlink" href={`/app?ticket=${incident.victimTicket}`} target="_blank" rel="noreferrer">App da placa {incident.victimPlaca} →</a>
                    <a className="navlink" href={`/app?ticket=${incident.offenderTicket}`} target="_blank" rel="noreferrer">App da placa {incident.offenderPlaca} →</a>
                  </div>
                </div>
              )}

              {realocs.length > 0 && (
                <div className="realoc-list">
                  <div className="lbl">Realocacoes em tempo real (ultimas)</div>
                  {realocs.map((r, i) => (
                    <div className="realoc" key={i}>
                      <span className="t">{hhmmss(r.ts)}</span>
                      <span className="m">
                        <b>{r.placa}</b> · {r.de ?? 'fila'} → <b>{r.para ?? 'aguardando vaga'}</b> — {r.motivo}
                        {' '}<a href={`/app?ticket=${r.ticket}`} target="_blank" rel="noreferrer" style={{ color: 'var(--blue)' }}>ver app</a>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="hint">
                <b>Como funciona:</b> cada carro chega na cancela (chegadas tipo Poisson), retira o ticket da vaga mais proxima e leva alguns segundos ate estacionar.
                O sensor so confirma a ocupacao depois de <b>10 s</b> com a vaga preenchida (<code>OCCUPANCY_CONFIRM_SECONDS</code>) — se esvaziar antes, a leitura e descartada.
                Na confirmacao, a camera identifica a placa: se quem parou <b>nao e o dono da reserva</b>, o app dele passa a mostrar a vaga onde ele esta e o dono recebe
                <b> a vaga livre mais proxima</b> no app, na hora. A saida dispara o <b>debounce</b> (<code>DEBOUNCE_SECONDS</code>) antes da vaga voltar a ser ofertada.
              </div>
            </div>
          </div>

          }
          {physical && <div className="panel"><div className="panel-h"><h2>Operação física</h2></div><div className="panel-b">
            {spots.some(s => !s.sensorOnline) && <p role="status">Ha vagas sem leitura valida dos sensores. Isso nao significa estacionamento lotado: confira os dispositivos antes de emitir tickets.</p>}
            <p>Presença recebida dos ESP32 por MQTT. Placas recebidas do leitor de câmera ou cadastradas na entrada.</p>
            <p>Três vagas instrumentadas. A prioridade de alocação é A-01, A-02 e A-03.</p>
            <a className="navlink" href="/hardware">Conferir conectividade, leituras e backup →</a>
            {realocs.map((r,i) => <p key={i}>{r.placa}: {r.de ?? 'fila'} → {r.para ?? 'aguardando'} · {r.motivo}</p>)}
          </div></div>}
          <BI />
        </div>

        <div className="col">
          <GatePanel free={free} vouchers={vouchers} spots={spots} realocs={realocs} onPull={pullTicket} />
          <div className="panel">
            <div className="panel-h"><h2>Log MQTT em tempo real</h2><span className="sub">topico parking/#</span></div>
            <div className="panel-b">
              <div className="log">
                {logs.map((l, i) => (
                  <div key={i} className={'log-line ' + l.src + (l.warn ? ' warn' : '')}>
                    <span className="t">{hhmmss(l.ts)}</span>
                    <span className="src">[{l.src}]</span>
                    <span className="msg">{l.msg}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer>
        Smart Parking — alocacao dinamica e monitoramento de vagas via IoT · Leandro Klaus · Manaus/AM 2026<br />
        ESP32 + MQTT + NestJS + SQLite persistente + Socket.IO
      </footer>
    </div>
  );
}

function GatePanel({ free, vouchers, spots, realocs, onPull }: { free: number; vouchers: Voucher[]; spots: Spot[]; realocs: Realoc[]; onPull: () => void }) {
  // status do ticket ao vivo, tirado da vaga que esta com o ticket dele AGORA
  // (pode nao ser a do papel, se ele foi realocado)
  function live(v: Voucher): { t: string; cls: string; vaga?: string } {
    const s = spots.find((x) => x.ticketId === v.ticket);
    if (s) {
      const moved = s.id !== v.vaga ? s.id : undefined;
      if (s.status === 'reserved') return { t: moved ? `Realocado → ${moved} · a caminho` : 'A caminho', cls: moved ? 'blue' : 'amber', vaga: moved };
      if (s.status === 'confirming') return { t: 'Estacionando (confirmando)', cls: 'conf', vaga: moved };
      if (s.status === 'occupied') return { t: moved ? `Estacionado em ${moved}` : 'Estacionado', cls: 'red', vaga: moved };
      if (s.status === 'cooldown') return { t: 'Saindo', cls: 'cool', vaga: moved };
    }
    const r = realocs.find((x) => x.ticket === v.ticket);
    if (r && r.para === null) return { t: 'Aguardando vaga livre', cls: 'amber' };
    return { t: 'Encerrado', cls: 'muted' };
  }
  return (
    <div className="panel">
      <div className="panel-h"><h2>Cancela de entrada</h2><span className="sub">GET /api/vagas/proxima-disponivel</span></div>
      <div className="panel-b">
        <div className="gate-free">Vagas livres: <b>{free}</b></div>
        <button className="ticket-btn" disabled={free === 0} onClick={onPull}>{free === 0 ? (spots.some(s => s.sensorOnline === false) ? 'Sem vagas disponiveis · conferir sensores' : 'Sem vagas disponiveis agora') : 'Retirar ticket'}</button>
        {free === 0 && <a className="vlink" href="/hardware">Conferir leituras, reservas e vacancia →</a>}
        <div className="printer">
          <div className="printer-label">Tickets emitidos · acompanhamento, QR Code e impressao</div>
          {vouchers.length === 0 && <div className="empty-print">Nenhum ticket emitido ainda.</div>}
          {vouchers.map((v) => {
            const ls = live(v);
            return (
              <div className="voucher" key={v.ticket}>
                <div className="vh">SMART PARKING - SHOPPING MANAUS</div>
                <div className="vspot"><div className="lbl">SUA VAGA RESERVADA</div><div className="big">{v.vaga}</div></div>
                <div className="meta"><span>Setor {v.setor}</span><span>{v.ticket}</span></div>
                <div className="meta"><span>Placa</span><span>{v.placa}</span></div>
                <div className="meta"><span>Entrada</span><span>{new Date(v.emitidoEm).toLocaleTimeString('pt-BR')}</span></div>
                <div className="bc"></div>
                <div className="bc-n">{v.ticket}</div>
                <div className={'vstatus ' + ls.cls}>{ls.t}</div>
                <a className="vlink" href={`/app?ticket=${v.ticket}`} target="_blank" rel="noreferrer">Acompanhe sua vaga no app →</a>
                <a className="vlink" href={`/cancela?ticket=${encodeURIComponent(v.ticket)}`} target="_blank" rel="noreferrer">Ver QR Code / imprimir este ticket →</a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BI() {
  const [rep, setRep] = useState<any>(null);
  useEffect(() => {
    let active = true, revision = 0, queued: ReturnType<typeof setTimeout> | undefined;
    const socket = getSocket();
    const load = async () => {
      const current = ++revision;
      try {
        const response = await fetch(`${API}/api/relatorios/ocupacao`, {cache:'no-store'});
        if (!response.ok) return;
        const data = await response.json();
        if (active && current === revision) setRep(data);
      } catch {}
    };
    const changed = () => { if (!queued) queued = setTimeout(() => { queued = undefined; void load(); }, 100); };
    socket.on('state', changed); socket.on('connect', changed);
    load();
    const t = setInterval(load, 2000);
    return () => { active = false; clearInterval(t); clearTimeout(queued); socket.off('state', changed); socket.off('connect', changed); };
  }, []);
  const avg = rep?.permanenciaMediaSec || 0;
  const avgTxt = avg < 90 ? `${Math.round(avg)}s` : `${Math.floor(avg / 60)}min ${pad2(Math.round(avg % 60))}s`;
  return (
    <div className="panel">
      <div className="panel-h">
        <h2>Ocupacao por setor (BI)</h2>
        <span className="sub">permanencia media: {avg ? avgTxt : '—'} · realocacoes: {rep?.realocacoes ?? 0} · falsos positivos evitados: {rep?.falsosPositivos ?? 0}</span>
      </div>
      <div className="panel-b">
        <div className="bi">
          {(rep?.porSetor || []).map((c: any) => {
            const pct = c.total ? Math.round((c.ocupadas / c.total) * 100) : 0;
            const color = pct > 75 ? 'var(--red)' : pct > 45 ? 'var(--amber)' : 'var(--green)';
            return (
              <div className="bi-card" key={c.setor}>
                <div className="lbl"><span><b>{c.setor}</b> {c.nome}</span><span className="pct">{pct}%</span></div>
                <div className="meter"><i style={{ width: pct + '%', background: color }}></i></div>
                <div className="bi-foot"><span>{c.ocupadas}/{c.total} ocupadas</span><span>{c.livres} livres</span></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
