import { NextRequest, NextResponse } from 'next/server';

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path === '/app' || path === '/operador') {
    const response = NextResponse.next();
    response.headers.set('Referrer-Policy', 'no-referrer');
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
  const expected = process.env.OPERATOR_KEY;
  if (expected && req.cookies.get('sp_operator')?.value === expected) return NextResponse.next();
  if (path.startsWith('/api/')) return NextResponse.json({error: 'Acesso exclusivo da operacao.'}, {status: 403});
  const url = req.nextUrl.clone();
  url.pathname = '/operador'; url.search = '';
  url.searchParams.set('next', path);
  return NextResponse.redirect(url);
}

export const config = {matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']};
