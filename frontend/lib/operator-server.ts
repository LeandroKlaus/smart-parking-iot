import type { NextApiRequest } from 'next';
import { timingSafeEqual } from 'node:crypto';

export function operatorAllowed(req: NextApiRequest): boolean {
  const expected = process.env.OPERATOR_KEY || '';
  const value = req.cookies.sp_operator || '';
  const a = Buffer.from(value), b = Buffer.from(expected);
  return !!expected && a.length === b.length && timingSafeEqual(a, b);
}

export function backendOrigin() {
  return process.env.SERVER_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
}
