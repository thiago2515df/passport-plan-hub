import { createClient } from '@libsql/client';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makeService } from './core.mjs';

const origin = 'https://validation.example.invalid';
const title = 'Verificação transitória';
const password = 'Secure-' + randomBytes(24).toString('hex');
const tag = randomBytes(12).toString('hex');
const emails = [0, 1].map(i => `validation-${tag}-${i}@example.invalid`);
const sqlState = e => typeof e?.code === 'string' && /^[A-Z0-9_]{1,60}$/.test(e.code) ? e.code : 'SEM_CODIGO';
function checked(condition, message) { if (!condition) throw new Error('VERIFICAÇÃO: ' + message); }

export async function verify(client) {
  let tx = await client.transaction('write');
  const ids = [];
  let phase = 'chaves estrangeiras';
  try {
    const pragma = await tx.execute('PRAGMA foreign_keys');
    checked(Number(pragma.rows[0]?.foreign_keys) === 1, 'chaves estrangeiras desligadas na conexão de gravação');
    phase = 'provisionamento privado';
    const options = { client: tx, origin, secret: randomBytes(32).toString('hex') };
    const provisioning = makeService({ ...options, provisioning: true });
    for (const email of emails) {
      const profile = await provisioning.auth.api.signUpEmail({ body: { email, name: title, password } });
      checked(profile?.user?.id, 'provisionamento não retornou um ID');
      ids.push(profile.user.id);
      await tx.execute({ sql: "INSERT INTO proposal_staff (user_id,role) VALUES (?,'seller')", args: [profile.user.id] });
      await tx.execute({ sql: "INSERT INTO seller_proposal_permissions VALUES (?, 'create_proposals')", args: [profile.user.id] });
    }
    phase = 'login';
    const app = makeService(options);
    const req = (path, { method = 'GET', body, cookie, ip = '192.0.2.10' } = {}) =>
      app.handle(new Request(origin + path, { method, headers: {
        Origin: origin, 'X-Forwarded-For': ip, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}),
      }, body: body === undefined ? undefined : JSON.stringify(body) }));
    const cookies = [];
    for (const [i, email] of emails.entries()) {
      const r = await req('/api/auth/sign-in/email', { method: 'POST', body: { email, password }, ip: '192.0.2.' + (20 + i) });
      const cookie = r.headers.getSetCookie().find(v => v.includes('session_token='));
      checked(r.status === 200 && cookie?.includes('HttpOnly') && cookie?.includes('Secure'), 'login ou cookie seguro não confirmado');
      cookies.push(cookie.split(';')[0]);
    }
    phase = 'isolamento de vendedores';
    checked((await req('/api/propostas')).status === 401, 'a listagem exige login');
    const created = [];
    for (const cookie of cookies) {
      const r = await req('/api/propostas', { method: 'POST', cookie, body: { title, payload: { total_cents: 50000 } } });
      checked(r.status === 201, 'não foi possível salvar a proposta');
      created.push((await r.json()).id);
    }
    checked((await req('/api/propostas/' + created[0], { cookie: cookies[0] })).status === 200, 'dono não conseguiu ler');
    checked((await req('/api/propostas/' + created[0], { cookie: cookies[1] })).status === 404, 'outra conta não foi bloqueada');
    phase = 'versão, publicação e aceite';
    const now = Date.now(), pub = randomUUID();
    for (const [i, id] of created.entries()) {
      await tx.execute({ sql: "INSERT INTO proposal_versions VALUES (?,1,?,'{}','{}',?)", args: [id, ids[i], now] });
    }
    await tx.execute({ sql: 'INSERT INTO proposal_publications VALUES (?,?,1,?,?,?,NULL)', args: [pub, created[0], randomBytes(32).toString('hex'), now, now + 60000] });
    const insert = (id) => tx.execute({ sql: "INSERT INTO proposal_acceptances VALUES (?,?,1,'option',50000,'BRL','{}',?)", args: [id, pub, now] });
    let wrongRejected = false;
    try { await insert(created[1]); } catch (e) {
      wrongRejected = sqlState(e).includes('FOREIGNKEY') || /FOREIGN KEY constraint failed/i.test(e?.message ?? '');
    }
    checked(wrongRejected, 'o banco não confirmou a rejeição do aceite de outra proposta');
    await insert(created[0]);
    checked((await tx.execute({ sql: 'SELECT total_cents FROM proposal_acceptances WHERE proposal_id=?', args: [created[0]] })).rows[0]?.total_cents === 50000, 'aceite válido não foi encontrado');
  } catch (e) {
    const safe = e?.message?.startsWith('VERIFICAÇÃO:') ? e.message.slice(12) : null;
    throw new Error(safe || `etapa "${phase}" não passou (${sqlState(e)}).`);
  } finally {
    if (!tx.closed) await tx.rollback();
    tx.close();
  }
  const check = await client.execute({
    sql: 'SELECT count(*) AS remaining FROM user WHERE email IN (?,?)',
    args: emails,
  });
  checked(Number(check.rows[0]?.remaining) === 0, 'não confirmou a limpeza');
}

async function main() {
  const [raw, token] = (await readFile('/dev/stdin', 'utf8')).trim().split('\n');
  const url = new URL(raw);
  if ((url.protocol !== 'libsql:' && url.protocol !== 'https:') || url.username || url.password || url.port || url.search || url.hash ||
      !/^[a-z0-9]{26}-propostas-novo\.lite\.bunnydb\.net$/i.test(url.hostname) || !['', '/'].includes(url.pathname) || !/^[A-Za-z0-9._~-]+$/.test(token)) {
    throw new Error('use apenas o endereço e token do banco novo propostas-novo.');
  }
  const client = createClient({ url: 'https://' + url.hostname.toLowerCase(), authToken: token });
  try {
    await verify(client);
    console.log('Bunny: login, gravação e isolamento confirmados; versão e aceite conferidos. Nenhum cadastro de teste ficou salvo.');
  } finally { client.close(); }
}

if (process.argv[1]?.endsWith('/verify-bunny.mjs')) {
  main().catch(error => { console.error('Validação não concluída:', error.message); process.exitCode = 1; });
}
