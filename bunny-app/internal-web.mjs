import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createClient } from '@libsql/client';
import { makeService } from './core.mjs';
import { useOriginalUiPath, forwardOriginalUi, forwardOriginalRpc } from './original-gateway.mjs';

const port = 3818;
export const origin = 'http://127.0.0.1:' + port;
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/app.css', ['app.css', 'text/css; charset=utf-8']],
]);
export function createInternalServer(service, { originalUi = false, requestOrigin = origin } = {}) {
  const hostname = new URL(requestOrigin).host;
  return createServer({ maxHeaderSize: 8192, requestTimeout: 30000 }, async (req, res) => {
    const finish = (status, data, mime = 'application/json') => {
      res.writeHead(status, { 'Content-Type': mime }); res.end(data);
    };
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (req.headers.host !== hostname || !req.url?.startsWith('/')) return finish(403, '{}');
    try {
      const path = new URL(requestOrigin + req.url).pathname;
      if (originalUi && req.method === 'GET' && useOriginalUiPath(path)) {
        const nonce = randomBytes(18).toString('base64url');
        const page = await forwardOriginalUi(req.url, req.method, nonce);
        if (page.headers.get('content-type')?.includes('text/html')) {
          res.setHeader('Content-Security-Policy',
            "default-src 'self'; script-src 'self' 'nonce-" + nonce + "'; " +
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; " +
            "img-src 'self' https: data: blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'");
        }
        if (page.status >= 300 && page.status < 400) return finish(503, '{"erro":"A rota precisa de configuração."}');
        return finish(page.status, Buffer.from(await page.arrayBuffer()), page.headers.get('content-type') || 'application/octet-stream');
      }
      if (!originalUi && req.method === 'GET' && assets.has(path)) {
        const [file, mime] = assets.get(path);
        return finish(200, await readFile(new URL('./web/' + file, import.meta.url)), mime);
      }
      const originalRpc = originalUi && path.startsWith('/_serverFn/');
      if (!path.startsWith('/api/') && !originalRpc) return finish(404, '{}');
      const headers = new Headers();
      for (const key of ['content-type','origin','cookie','user-agent']) {
        if (typeof req.headers[key] === 'string') headers.set(key, req.headers[key]);
      }
      headers.set('X-Forwarded-For', '127.0.0.1');
      let length = 0;
      const chunks = [];
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 270000) return finish(413, '{}');
        chunks.push(chunk);
      }
      const init = { method: req.method, headers };
      if (!['GET','HEAD'].includes(req.method)) init.body = Buffer.concat(chunks);
      let response;
      if (originalRpc) {
        if (!["GET","POST"].includes(req.method) || (req.method === "POST" && headers.get("origin") !== requestOrigin)) return finish(403, '{}');
        const allowed = await service.handle(new Request(requestOrigin + '/api/equipe/eu', {headers}));
        if (!allowed.ok) return finish(401, '{}');
        const rpcHeader = req.headers['x-tsr-serverfn'];
        if (typeof rpcHeader === 'string') headers.set('x-tsr-serverfn', rpcHeader);
        const fetchSite = req.headers['sec-fetch-site'];
        if (fetchSite === 'same-origin') headers.set('Sec-Fetch-Site', fetchSite);
        response = await forwardOriginalRpc(req.url, req.method, headers, init.body, hostname);
        if (response.status >= 300 && response.status < 400) return finish(502, '{}');
        for (const key of ['x-tss-serialized','x-tss-framed','x-tss-raw']) {
          if (response.headers.has(key)) res.setHeader(key, response.headers.get(key));
        }
      } else response = await service.handle(new Request(requestOrigin + req.url, init));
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
let startupPhase = 'ler os dados do console';
function startupError(label) {
  return Object.assign(new Error(label), { safeStartup: true });
}
async function start() {
  const [raw = '', rawToken = '', rawEmail = '', password = ''] =
    (await readFile('/dev/stdin','utf8')).replace(/\r\n/g, '\n').split('\n');
  const token = rawToken.trim(), email = rawEmail.trim();
  startupPhase = 'conferir o endereço';
  let url;
  try { url = new URL(raw.trim()); } catch { throw startupError('URL inválida. Copie só a URL de conexão.'); }
  if ((url.protocol !== 'libsql:' && url.protocol !== 'https:') || url.username || url.password || url.port || url.search || url.hash ||
      !/^[a-z0-9]{26}-propostas-novo\.lite\.bunnydb\.net$/i.test(url.hostname) || !['','/'].includes(url.pathname) || !/^[A-Za-z0-9._~-]+$/.test(token)) {
    throw startupError('A URL ou o formato do token não corresponde ao banco propostas-novo.');
  }
  const client = createClient({ url: 'https://' + url.hostname.toLowerCase(), authToken: token });
  const options = { client, origin, secret: randomBytes(32).toString('hex'), local: true };
  const originalUi = process.env.BUNNY_ORIGINAL_UI === "1";
  const snapshot = originalUi ? await import("./generated/public-snapshot.mjs") : undefined;
  const service = makeService({ ...options, makeSnapshot: snapshot?.makePublicSnapshot });
  startupPhase = 'acessar o banco da Bunny';
  const { rows } = await client.execute("SELECT user_id FROM proposal_staff WHERE role = 'admin' AND active = 1 LIMIT 1");
  if (!rows.length) {
    console.log('Banco conectado. Ainda não há uma conta administrativa ativa.');
    if (!email || !password) throw startupError('Primeiro acesso requer e-mail e senha administrativa.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw startupError('O e-mail informado não tem formato válido.');
    if (password.length < 12 || password.length > 100) throw startupError('A senha escolhida precisa ter de 12 a 100 caracteres.');
    startupPhase = 'criar a primeira conta administrativa';
    if (await provisionFirstAdmin(client, options, { name: 'Administração', email, password })) console.log('Primeira conta da equipe criada.');
  }
  else console.log('Banco conectado. A conta administrativa existente não foi alterada.');
  startupPhase = 'abrir a porta interna';
  const server = createInternalServer(service, { originalUi });
  server.on('error', () => { console.error('Não foi possível abrir a porta da área interna.'); client.close(); process.exitCode = 1; });
  server.listen(port, process.env.BUNNY_INTERNAL_CONTAINER === '1' ? '0.0.0.0' : '127.0.0.1', () => console.log('Área interna pronta em ' + origin + ' (apenas via túnel).'));
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => server.close(() => client.close()));
}
if (process.argv[1]?.endsWith('/internal-web.mjs')) {
  start().catch((error) => {
    const code = typeof error?.code === 'string' && /^[A-Z0-9_]{1,45}$/.test(error.code) ? ' (' + error.code + ')' : '';
    const authCode = typeof error?.body?.code === 'string' && /^[A-Z0-9_]{1,60}$/.test(error.body.code) ? ' (' + error.body.code + ')' : '';
    console.error('Área interna não iniciada: ' + (error?.safeStartup ? error.message : startupPhase + code + authCode + '.'));
    process.exitCode = 1;
  });
}
