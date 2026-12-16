import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createClient } from '@libsql/client';
import { makeService } from './core.mjs';

const port = 3818;
export const origin = 'http://127.0.0.1:' + port;
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/app.css', ['app.css', 'text/css; charset=utf-8']],
]);
export function createInternalServer(service) {
  return createServer({ maxHeaderSize: 8192, requestTimeout: 30000 }, async (req, res) => {
    const finish = (status, data, mime = 'application/json') => {
      res.writeHead(status, { 'Content-Type': mime }); res.end(data);
    };
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (req.headers.host !== '127.0.0.1:' + port || !req.url?.startsWith('/')) return finish(403, '{}');
    try {
      const path = new URL(origin + req.url).pathname;
      if (req.method === 'GET' && assets.has(path)) {
        const [file, mime] = assets.get(path);
        return finish(200, await readFile(new URL('./web/' + file, import.meta.url)), mime);
      }
      if (!path.startsWith('/api/')) return finish(404, '{}');
      const headers = new Headers();
      for (const key of ['content-type','origin','cookie','user-agent']) {
        if (typeof req.headers[key] === 'string') headers.set(key, req.headers[key]);
      }
      headers.set('X-Forwarded-For', '127.0.0.1');
      let length = 0;
      const chunks = [];
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 70000) return finish(413, '{}');
        chunks.push(chunk);
      }
      const init = { method: req.method, headers };
      if (!['GET','HEAD'].includes(req.method)) init.body = Buffer.concat(chunks);
      const response = await service.handle(new Request(origin + req.url, init));
      const cookies = response.headers.getSetCookie();
      if (cookies.length) res.setHeader('Set-Cookie', cookies);
      return finish(response.status, Buffer.from(await response.arrayBuffer()), response.headers.get('content-type') || 'application/json');
    } catch {
      if (!res.headersSent) finish(502, '{"erro":"A operação não pôde ser concluída."}');
      else res.end();
    }
  });
}

export async function provisionFirstAdmin(client, options, details) {
  const tx = await client.transaction('write');
  try {
    const { rows } = await tx.execute("SELECT user_id FROM proposal_staff WHERE role = 'admin' LIMIT 1");
    if (rows.length) {
      await tx.rollback();
      return false;
    }
    const { user } = await makeService({ ...options, client: tx, provisioning: true }).auth.api.signUpEmail({ body: details });
    const { rowsAffected } = await tx.execute({
      sql: "INSERT INTO proposal_staff (user_id,role) VALUES (?,'admin')", args: [user.id],
    });
    if (rowsAffected !== 1) throw Error('Admin não criado.');
    await tx.commit();
    return true;
  } finally {
    if (!tx.closed) await tx.rollback();
    tx.close();
  }
}
async function start() {
  const [raw, token, email, password] = (await readFile('/dev/stdin','utf8')).split('\n');
  const url = new URL(raw);
  if ((url.protocol !== 'libsql:' && url.protocol !== 'https:') || url.username || url.password || url.port || url.search || url.hash ||
      !/^[a-z0-9]{26}-propostas-novo\.lite\.bunnydb\.net$/i.test(url.hostname) || !['','/'].includes(url.pathname) || !/^[A-Za-z0-9._~-]+$/.test(token)) {
    throw Error('Endereço ou credencial fora do formato permitido.');
  }
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password?.length < 12 || password?.length > 100)) {
    throw Error('E-mail inválido ou senha fora do tamanho de 12 a 100 caracteres.');
  }
  const client = createClient({ url: 'https://' + url.hostname.toLowerCase(), authToken: token });
  const options = { client, origin, secret: randomBytes(32).toString('hex'), local: true };
  const service = makeService(options);
  const { rows } = await client.execute("SELECT user_id FROM proposal_staff WHERE role = 'admin' AND active = 1 LIMIT 1");
  if (!rows.length) {
    if (!email || !password) throw Error('Primeiro acesso requer e-mail e senha administrativa.');
    if (await provisionFirstAdmin(client, options, { name: 'Administração', email, password })) console.log('Primeira conta da equipe criada.');
  }
  const server = createInternalServer(service);
  server.on('error', () => { console.error('Não foi possível abrir a porta da área interna.'); client.close(); process.exitCode = 1; });
  server.listen(port, process.env.BUNNY_INTERNAL_CONTAINER === '1' ? '0.0.0.0' : '127.0.0.1', () => console.log('Área interna pronta em ' + origin + ' (apenas via túnel).'));
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => server.close(() => client.close()));
}
if (process.argv[1]?.endsWith('/internal-web.mjs')) {
  start().catch(() => { console.error('Não foi possível iniciar a área interna. Confira URL, token e credenciais da primeira conta.'); process.exitCode = 1; });
}
