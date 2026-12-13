import type { GetServerSideProps } from 'next';

export const getServerSideProps: GetServerSideProps = async ({ req, res, query }) => {
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '');
  const key = process.env.OPERATOR_KEY;
  res.setHeader('Cache-Control', 'no-store');
  if (!local || !key) { res.statusCode = 403; return {props: {}}; }
  res.setHeader('Set-Cookie', `sp_operator=${key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`);
  const next = typeof query.next === 'string' && query.next.startsWith('/') && !query.next.startsWith('//') && !query.next.startsWith('/operador') ? query.next : '/';
  return {redirect: {destination: next, permanent: false}};
};

export default function Operador() {
  return <main className="app-screen"><div className="app-card"><h1>Acesso da operacao</h1>
    <p>O painel e acessivel pelo notebook da operacao, em http://localhost:3001.</p>
    <p>Para acompanhar sua vaga, abra o link individual do QR Code emitido na cancela.</p>
  </div></main>;
}
