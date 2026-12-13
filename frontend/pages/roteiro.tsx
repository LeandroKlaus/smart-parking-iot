import { useEffect, useState } from 'react';
import { API, getSocket } from '../lib/socket';

export default function Roteiro() {
  const [spots, setSpots] = useState<any[]>([]);
  useEffect(() => {
    const socket = getSocket();
    const update = (s: any[]) => setSpots(s);
    socket.on('state', update);
    fetch(`${API}/api/spots`).then(r => r.json()).then(update).catch(() => {});
    return () => { socket.off('state', update); };
  }, []);
  const ready = spots.filter(s => s.sensorOnline).length;
  const available = spots.filter(s => s.available ?? s.status === 'free').length;
  return <main className="flow-guide">
    <a className="navlink" href="/">← Voltar ao painel</a>
    <h1>Da entrada ao alerta no celular</h1>
    <p>O ticket identifica o motorista. O sensor informa presenca; a camera identifica a placa. O QR abre o acompanhamento daquele ticket.</p>
    <div className="app-card"><b>Prazo de chegada: 2 minutos a partir da emissao</b><p>O motorista acompanha a contagem regressiva e a duracao total no QR. A leitura da placa na vaga e a presenca confirmada mantem o ticket ativo ate a saida. Sem estacionamento identificado no prazo, a reserva expira. Realocar nao reinicia os 2 minutos.</p><p>O painel e acessivel pelo notebook, usando localhost. O QR individual abre apenas o ticket do motorista.</p></div>
    <div className="app-card" role="status"><b>Agora: {ready}/{spots.length || 3} sensores com leitura valida · {available} vagas disponiveis</b>
      {available === 0 && <p>Ainda nao e possivel emitir ticket. Confira os sensores e aguarde a liberacao das vagas. Sem leitura nao significa lotado.</p>}
      <a className="navlink" href="/hardware">Conferir dispositivos →</a>
    </div>
    <section><h2>1. Preparar as vagas</h2>
      <p>Mantenha os ESP32 ligados e conectados ao Wi-Fi do notebook. Sem o alvo de presenca, cada sensor deve medir um fundo real acima do limiar configurado. Nao receber eco e uma falha, nao uma vaga livre.</p>
      <p>Confira as leituras em Dispositivos. Para o roteiro abaixo, comece com A-01, A-02 e A-03 livres, com sensores validos e sem reservas anteriores. Se houve uma saida, aguarde 120 segundos de ausencia valida para liberar.</p>
    </section>
    <section><h2>2. Emitir o primeiro ticket</h2>
      <p>Abra a Cancela, informe <b>ABC1D23</b> e clique <b>RETIRAR TICKET</b>. Com o estado inicial correto, ele recebe A-01. O ticket mostra placa, codigo, vaga inicial e QR Code.</p>
      <p>Se uma camera estiver configurada no ponto entrada, ela pode fazer o cadastro automaticamente. Para aprender o fluxo, voce pode informar a placa manualmente.</p>
      <a className="navlink" href="/cancela" target="_blank" rel="noreferrer">Abrir cancela →</a>
    </section>
    <section><h2>3. Escanear e acompanhar</h2>
      <p>No celular, conecte ao mesmo Wi-Fi do notebook e escaneie o QR pela camera. Abra o link reconhecido: ele ja contem o codigo do ticket. Confira a placa, a vaga e o indicador <b>ao vivo</b>.</p>
      <p>Toque em <b>Ativar som dos alertas</b> e ouca o teste. Mantenha a pagina aberta e o volume ligado. O aviso visual funciona mesmo sem ativar o som.</p>
      <p>O QR usa o endereco do notebook na rede. Se nao abrir, teste o link escrito sob o QR e confira Wi-Fi, perfil Privado e firewall. O QR pode ser lido na tela ou em papel usando <b>Imprimir ticket / salvar PDF</b>.</p>
    </section>
    <section><h2>4. Criar a segunda reserva</h2>
      <p>Na Cancela, cadastre <b>DEF4G56</b>. Com as tres vagas disponiveis no inicio, ele recebe A-02. Escaneie o QR desse segundo ticket em outro celular ou abra o aplicativo dele em outra aba.</p>
      <p><b>Para filmar a realocacao, acompanhe principalmente o ticket DEF4G56</b>, pois ele e o motorista que perdera a reserva. Reabra tickets anteriores pelo seletor da Cancela ou pelo link de QR no painel; isso nao cria outra entrada.</p>
    </section>
    <section><h2>5. Colocar ABC na vaga errada</h2>
      <p>Inicie o leitor da camera que observa A-02. Coloque nessa vaga o alvo de presenca e o cartao <b>ABC1D23</b>, embora o ticket ABC indique A-01. Confira a placa reconhecida no leitor e a leitura valida de presenca do sensor.</p>
      <p>Mantenha o alvo parado. O servidor confirma a presenca por 10 segundos e cruza a identidade com as reservas. O reconhecimento da camera pode acrescentar tempo.</p>
      <p>ABC passa a ocupar A-02. DEF recebe outra vaga disponivel, normalmente A-01 neste roteiro. A tela do ticket DEF muda automaticamente e mostra <b>A vaga mudou de A-02 para A-01</b>, com som se ele foi ativado. Toque em Entendi para fechar o aviso.</p>
      <p>Se nao existir outra vaga saudavel e disponivel, DEF entra na fila e recebe nova indicacao quando uma vaga liberar. Siga sempre a vaga mostrada pelo sistema, sem alterar registros no banco.</p>
    </section>
    <section><h2>6. Estacionar DEF na nova vaga</h2>
      <p>Coloque o segundo alvo na vaga indicada no aplicativo de DEF e apresente o cartao DEF4G56 a camera configurada nesse ponto. A presenca e a leitura da placa confirmam o estacionamento daquele ticket.</p>
      <p>O QR original continua valido: ele aponta para o ticket, nao fixa a vaga. A vaga impressa e a de emissao; o aplicativo mostra a atual.</p>
    </section>
    <section><h2>7. Mostrar a saida e salvar o ensaio</h2>
      <p>Retire alvo e cartao, deixando o sensor medir o fundo. Mostre a vacancia no painel e aguarde 120 segundos de ausencia valida. Desligar o ESP32 nao representa saida.</p>
      <p>Confira a liberacao da vaga e o historico do ticket. Ao terminar os ciclos, faca backup pela opcao 3 do menu do computador ou pela tela de dispositivos.</p>
    </section>
    <div className="app-card"><b>O que gravar no video</b><p>Montagem → sensores validos → duas reservas → QR escaneado no celular → ABC na A-02 → alerta e nova vaga de DEF → saida e liberacao. Se cortar a espera de 120 segundos, indique o corte e mostre os horarios.</p></div>
  </main>;
}
