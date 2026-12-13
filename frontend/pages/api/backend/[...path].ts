import type { NextApiRequest, NextApiResponse } from 'next';
import { backendOrigin, operatorAllowed } from '../../../lib/operator-server';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!operatorAllowed(req)) return res.status(403).json({error: 'Acesso exclusivo da operacao.'});
  const segments = Array.isArray(req.query.path) ? req.query.path : [];
  if (segments[0] !== 'api') return res.status(400).json({error: 'Rota invalida.'});
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(req.query)) {
    if (key === 'path') continue;
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, v);
  }
  try {
    const response = await fetch(`${backendOrigin()}/${segments.map(encodeURIComponent).join('/')}?${query}`, {
      method: req.method, headers: {'Content-Type': 'application/json', 'x-operator-key': process.env.OPERATOR_KEY || ''},
      body: ['GET', 'HEAD'].includes(req.method || 'GET') ? undefined : JSON.stringify(req.body ?? {}),
      signal: AbortSignal.timeout(10000),
    });
    res.status(response.status).setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
    return res.send(Buffer.from(await response.arrayBuffer()));
  } catch { return res.status(502).json({error: 'Servidor indisponivel.'}); }
}
