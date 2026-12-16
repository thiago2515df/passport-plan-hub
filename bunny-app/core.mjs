import { randomUUID } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { drizzle } from 'drizzle-orm/libsql';
import { publicationHandlers } from "./publication.mjs";
import * as schema from './schema.mjs';

const json = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});
const MAX_BYTES = 256 * 1024;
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

export function makeService({ client, origin, secret, provisioning = false, local = false, makeSnapshot }) {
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
  const links = publicationHandlers({ client, makeSnapshot, json, readJson });
  return {
    auth,
    async handle(request) {
      const { pathname, searchParams } = new URL(request.url);
      if (request.method !== 'GET' && request.headers.get('origin') !== origin) return blocked();
      const publicLink = pathname.match(/^\/api\/public\/propostas\/([a-f0-9]{48})(\/aceite)?$/);
      if (publicLink && makeSnapshot) {
        if (!publicLink[2] && request.method === 'GET') return links.view(publicLink[1]);
        if (publicLink[2] && request.method === 'POST') return links.accept(publicLink[1],request);
        return json({},405);
      }
      if (pathname.startsWith('/api/auth/')) {
        const authMethods = { '/api/auth/sign-in/email': 'POST', '/api/auth/sign-out': 'POST', '/api/auth/get-session': 'GET' };
        if (!Object.hasOwn(authMethods, pathname) || authMethods[pathname] !== request.method) return json({}, 404);
        return auth.handler(request);
      }
      const commissionRoute = pathname.match(/^\/api\/comissoes(?:\/([A-Za-z0-9_-]{1,100}))?$/);
      if (!pathname.startsWith('/api/propostas') && pathname !== '/api/equipe/eu' && pathname !== '/api/equipe/permissao' && !commissionRoute) return json({}, 404);
      const who = await actor(request.headers);
      if (!who) return json({ erro: 'Entre com uma conta da equipe.' }, 401);
      if (pathname === '/api/equipe/eu' && request.method === 'GET') return json({ id: who.id, name: who.name, role: who.role });
      if (pathname === '/api/equipe/permissao') {
        if (request.method !== 'GET') return json({},404);
        const permission = searchParams.get('permission') || '';
        if (permission && !['search_hotels','search_flights','manage_transport','create_proposals'].includes(permission)) return blocked();
        if (permission && who.role !== 'admin') {
          const right = await client.execute({sql:"SELECT permission FROM seller_proposal_permissions WHERE user_id=? AND permission=?",args:[who.id,permission]});
          if (!right.rows.length) return blocked();
        }
        if (['search_hotels','search_flights'].includes(permission)) {
          const rates = await client.execute({sql:"SELECT count(*) AS n FROM seller_proposal_commissions WHERE seller_id=?",args:[who.id]});
          const stamp = await client.execute({sql:"SELECT updated_at FROM proposal_workspace_settings WHERE key=?",args:['commission:'+who.id]});
          if (rates.rows[0]?.n !== 3 || !stamp.rows.length) return json({erro:"As comissões precisam ser confirmadas antes de pesquisar."},409);
        }
        return json({userId:who.id,admin:who.role==='admin'});
      }
      if (commissionRoute) {
        const target = commissionRoute[1] || who.id;
        const services = ['hotel', 'air', 'bus'];
        if (target !== who.id && who.role !== 'admin') return blocked();
        const configKey = 'commission:' + target;
        if (request.method === 'GET') {
          const got = await client.execute({ sql: "SELECT service,kind,amount FROM seller_proposal_commissions WHERE seller_id = ?", args: [target] });
          const saved = await client.execute({ sql: "SELECT updated_at FROM proposal_workspace_settings WHERE key = ?", args: [configKey] });
          const rules = Object.fromEntries(services.map(service => {
            const rule = got.rows.find(row => row.service === service);
            return [service, rule ? {kind:rule.kind, value: Number(rule.amount)/100} : {kind:'fixed',value:0}];
          }));
          return json({...rules, configured: got.rows.length === 3 && !!saved.rows[0], updatedAt: saved.rows[0] ? new Date(Number(saved.rows[0].updated_at)).toISOString() : null});
        }
        if (request.method !== 'POST') return json({},404);
        if (who.role !== 'admin') return blocked();
        let body;
        try { body = await readJson(request); } catch { return json({},400); }
        if (!services.every(s => ['fixed','percent'].includes(body?.[s]?.kind) &&
          typeof body[s].value === 'number' && Number.isFinite(body[s].value) && body[s].value >= 0 &&
          body[s].value <= (body[s].kind === 'percent' ? 100 : 1000000))) return json({},400);
        const member = await client.execute({sql:"SELECT user_id FROM proposal_staff WHERE user_id=? AND active=1",args:[target]});
        if (!member.rows.length) return json({},404);
        await client.batch([
          ...services.map(service => ({sql:"INSERT INTO seller_proposal_commissions (seller_id,service,kind,amount) VALUES (?,?,?,?) ON CONFLICT(seller_id,service) DO UPDATE SET kind=excluded.kind, amount=excluded.amount",args:[target,service,body[service].kind,Math.round(body[service].value*100)]})),
          {sql:"INSERT INTO proposal_workspace_settings (key,value_json,updated_by,updated_at) VALUES (?,'true',?,?) ON CONFLICT(key) DO UPDATE SET updated_by=excluded.updated_by, updated_at=max(proposal_workspace_settings.updated_at+1,excluded.updated_at)",args:[configKey,who.id,Date.now()]},
        ], 'write');
        return json({ok:true});
      }
      if (who.role === 'seller') {
        const { rows } = await client.execute({
          sql: "SELECT permission FROM seller_proposal_permissions WHERE user_id = ? AND permission = 'create_proposals'",
          args: [who.id],
        });
        if (!rows.length) return blocked();
      }
      const publish = pathname.match(/^\/api\/propostas\/([a-f0-9-]{36})\/publicar$/);
      if (publish) return links.publish(publish[1],who,request);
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
            matchWhere + " AND updated_at = ? AND NOT EXISTS(SELECT 1 FROM proposal_acceptances WHERE proposal_id=bunny_proposals.id) RETURNING id, updated_at",
          args: [input.title.trim(), JSON.stringify(input.payload), Date.now(), ...matchArgs, input.updated_at],
        });
        if (rows.length) return json({ id: rows[0].id, updated_at: rows[0].updated_at });
        const visible = await client.execute({ sql: "SELECT id FROM bunny_proposals WHERE " + matchWhere, args: matchArgs });
        return json({}, visible.rows.length ? 409 : 404);
      }
      const { rows } = await client.execute({
        sql: 'SELECT id, title, payload, updated_at, owner_id FROM bunny_proposals WHERE ' + matchWhere, args: matchArgs,
      });
      const row = rows[0];
      return row ? json({ id: row.id, title: row.title, payload: JSON.parse(row.payload), updated_at: row.updated_at, ownerId: row.owner_id }) : json({}, 404);
    },
  };
}
