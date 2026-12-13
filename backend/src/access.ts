import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

function same(value: unknown, expected: string): boolean {
  if (typeof value !== 'string' || !expected) return false;
  const a = Buffer.from(value), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function operatorAccess(config: ConfigService, headers: Record<string, any>, address = ''): boolean {
  const operator = config.get<string>('OPERATOR_KEY', '');
  const hardware = config.get<string>('HARDWARE_API_KEY', '');
  const cookie = String(headers.cookie ?? '').split(';').map(v => v.trim()).find(v => v.startsWith('sp_operator='))?.slice(12);
  if (same(headers['x-operator-key'], operator) || same(cookie, operator) || same(headers['x-hardware-key'], hardware)) return true;
  return !operator && !hardware && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address);
}

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private config: ConfigService) {}
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (/^\/api\/driver\/[^/]+\/?$/.test(req.path) && req.method === 'GET') return true;
    if (operatorAccess(this.config, req.headers, req.socket.remoteAddress)) return true;
    throw new ForbiddenException('Acesso reservado a operacao. Use o QR individual para acompanhar seu ticket.');
  }
}
