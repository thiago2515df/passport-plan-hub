import { randomUUID } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema.mjs';

const json = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});
const MAX_BYTES = 64 * 1024;
async function readJson(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw Error('content-type');
  const reader = request.body?.getReader();
  if (!reader) throw Error('empty');
  let bytes = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) throw Error('too large');
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export function makeService({ client, origin, secret, provisioning = false, local = false }) {
  const url = new URL(origin);
  if (url.origin !== origin || url.username || url.password || url.search || url.hash ||
      !(url.protocol === 'https:' || (local && origin === 'http://127.0.0.1:3818')) ||
      url.hostname.endsWith('.excursaobrasilia.com.br') || url.hostname === 'passport-plan-hub.lovable.app') {
    throw Error('Use uma origem nova e dedicada; a origem atual não é permitida.');
  }
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) throw Error('Segredo de sessão inválido.');
  const auth = betterAuth({
    appName: 'Excursão Brasília Propostas',
    baseURL: origin, secret,
    trustedOrigins: [origin],
    database: drizzleAdapter(drizzle(client, { schema }), { provider: 'sqlite', schema }),
    emailAndPassword: { enabled: true, disableSignUp: !provisioning, minPasswordLength: 12, autoSignIn: false },
    session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 30, cookieCache: { enabled: false } },
    advanced: { useSecureCookies: !local, cookiePrefix: 'excursao-propostas-bunny' },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 30 },
  });

  const actor = async (headers) => {
    const session = await auth.api.getSession({ headers });
    if (!session?.user?.id) return null;
    const { rows } = await client.execute({ sql: 'SELECT role FROM proposal_staff WHERE user_id = ? AND active = 1', args: [session.user.id] });
    const role = rows[0]?.role;
    return role === 'admin' || role === 'seller' ? { id: session.user.id, name: session.user.name, role } : null;
  };
  const blocked = () => json({ erro: 'Acesso não autorizado.' }, 403);
  return {
    auth,
    async handle(request) {
      const { pathname } = new URL(request.url);
      if (request.method !== 'GET' && request.headers.get('origin') !== origin) return blocked();
      if (pathname.startsWith('/api/auth/')) {
        const authMethods = { '/api/auth/sign-in/email': 'POST', '/api/auth/sign-out': 'POST', '/api/auth/get-session': 'GET' };
        if (!Object.hasOwn(authMethods, pathname) || authMethods[pathname] !== request.method) return json({}, 404);
        return auth.handler(request);
      }
      if (!pathname.startsWith('/api/propostas') && pathname !== '/api/equipe/eu') return json({}, 404);
      const who = await actor(request.headers);
      if (!who) return json({ erro: 'Entre com uma conta da equipe.' }, 401);
      if (pathname === '/api/equipe/eu' && request.method === 'GET') return json({ id: who.id, name: who.name, role: who.role });
      if (pathname === '/api/propostas' && request.method === 'POST') {
        let input;
        try { input = await readJson(request); } catch { return json({ erro: 'Dados inválidos.' }, 400); }
        if (typeof input?.title !== 'string' || !input.title.trim() || input.title.length > 160 ||
            !input.payload || typeof input.payload !== 'object' || Array.isArray(input.payload)) return json({ erro: 'Dados inválidos.' }, 400);
        const id = randomUUID(), now = Date.now();
        await client.execute({
          sql: 'INSERT INTO bunny_proposals (id, owner_id, title, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          args: [id, who.id, input.title.trim(), JSON.stringify(input.payload), now, now],
        });
        return json({ id, updated_at: now }, 201);
      }
      if (pathname === '/api/propostas' && request.method === 'GET') {
        const all = who.role === 'admin';
        const { rows } = await client.execute({
          sql: 'SELECT id, title, updated_at FROM bunny_proposals' + (all ? '' : ' WHERE owner_id = ?') + ' ORDER BY updated_at DESC LIMIT 100',
          args: all ? [] : [who.id],
        });
        return json({ propostas: rows.map(row => ({ id: row.id, title: row.title, updated_at: row.updated_at })) });
      }
      const match = pathname.match(/^\/api\/propostas\/([a-f0-9-]{36})$/);
      if (!match || !["GET", "PATCH"].includes(request.method)) return json({}, 404);
      const all = who.role === 'admin';
      const matchWhere = "id = ?" + (all ? "" : " AND owner_id = ?");
      const matchArgs = all ? [match[1]] : [match[1], who.id];
      if (request.method === "PATCH") {
        let input;
        try { input = await readJson(request); } catch { return json({ erro: "Dados inválidos." }, 400); }
        if (typeof input?.title !== "string" || !input.title.trim() || input.title.length > 160 ||
            !input.payload || typeof input.payload !== "object" || Array.isArray(input.payload) ||
            !Number.isSafeInteger(input.updated_at) || input.updated_at < 0) return json({ erro: "Dados inválidos." }, 400);
        const { rows } = await client.execute({
          sql: "UPDATE bunny_proposals SET title = ?, payload = ?, updated_at = max(updated_at + 1, ?) WHERE " +
            matchWhere + " AND updated_at = ? RETURNING id, updated_at",
          args: [input.title.trim(), JSON.stringify(input.payload), Date.now(), ...matchArgs, input.updated_at],
        });
        if (rows.length) return json({ id: rows[0].id, updated_at: rows[0].updated_at });
        const visible = await client.execute({ sql: "SELECT id FROM bunny_proposals WHERE " + matchWhere, args: matchArgs });
        return json({}, visible.rows.length ? 409 : 404);
      }
      const { rows } = await client.execute({
        sql: 'SELECT id, title, payload, updated_at FROM bunny_proposals WHERE ' + matchWhere, args: matchArgs,
      });
      const row = rows[0];
      return row ? json({ id: row.id, title: row.title, payload: JSON.parse(row.payload), updated_at: row.updated_at }) : json({}, 404);
    },
  };
}
