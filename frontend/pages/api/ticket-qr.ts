import type { NextApiRequest, NextApiResponse } from 'next';
import QRCode from 'qrcode';
import { publicOrigin } from '../../lib/public-origin';
import { backendOrigin, operatorAllowed } from '../../lib/operator-server';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!operatorAllowed(req)) return res.status(403).json({error: 'Acesso exclusivo da operacao.'});
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).end(); }
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
  if (!/^[A-Z0-9-]{1,64}$/.test(ticket)) return res.status(400).json({ error: 'Codigo de ticket invalido.' });
  try {
    const access = await fetch(`${backendOrigin()}/api/ticket-access/${encodeURIComponent(ticket)}`, {
      headers: {'x-operator-key': process.env.OPERATOR_KEY || ''}, signal: AbortSignal.timeout(5000),
    });
    if (!access.ok) return res.status(access.status).json({error: 'Ticket nao encontrado ou indisponivel.'});
    const view = await access.json();
    const { origin, localOnly } = publicOrigin(req.headers.host || 'localhost:3001');
    const url = `${origin}/app?ticket=${encodeURIComponent(ticket)}&token=${encodeURIComponent(view.token)}`;
    const image = await QRCode.toDataURL(url, { width: 256, margin: 4, errorCorrectionLevel: 'M' });
    return res.status(200).json({ url, image, localOnly, reservaExpiraEm: view.reservaExpiraEm });
  } catch {
    return res.status(500).json({ error: 'Nao foi possivel gerar o QR Code.' });
  }
}
