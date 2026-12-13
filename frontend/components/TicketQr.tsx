import { useEffect, useState } from 'react';

export default function TicketQr({ ticket }: { ticket: string }) {
  const [data, setData] = useState<{url: string; image: string; localOnly: boolean; reservaExpiraEm: string | null} | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setData(null); setError('');
    fetch(`/api/ticket-qr?ticket=${encodeURIComponent(ticket)}`, { signal: controller.signal })
      .then(async r => { if (!r.ok) throw Error(); return r.json(); })
      .then(setData).catch(e => { if (e.name !== 'AbortError') setError('Falha ao gerar QR Code. Reabra este ticket para tentar novamente.'); });
    return () => controller.abort();
  }, [ticket]);
  return <div className="ticket-qr">
    <b>Escaneie para acompanhar sua vaga</b>
    {data ? <>
      <img src={data.image} width={256} height={256} alt={`QR Code para acompanhar o ticket ${ticket}`} />
      <a className="ticket-url" href={data.url} target="_blank" rel="noreferrer">{data.url}</a>
      <p>Conecte o celular ao mesmo Wi-Fi do estacionamento. A vaga atual aparece no aplicativo.</p>
      {data.reservaExpiraEm && <p><b>Estacione ate {new Date(data.reservaExpiraEm).toLocaleTimeString('pt-BR')}.</b> O prazo de chegada e contado a partir da emissao. Acompanhe a contagem no QR.</p>}
      {data.localOnly && <p role="alert">Notebook sem endereco de rede local. Conecte ao Wi-Fi e reabra o ticket antes de escanear.</p>}
    </> : <p role="status">{error || 'Gerando QR Code...'}</p>}
  </div>;
}
