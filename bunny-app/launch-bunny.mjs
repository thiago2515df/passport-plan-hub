import { spawn } from 'node:child_process';
import { createClient } from '@libsql/client';
import { makeService } from './core.mjs';
import { createInternalServer } from './internal-web.mjs';
import { makePublicSnapshot } from './generated/public-snapshot.mjs';

import { resolveDeploymentOrigin } from './bunny-deployment-origin.mjs';

const stopWith = (label) => Object.assign(new Error(label), { diagnostic: label });
let step = 'configuração inicial';

function configured(env) {
  let origin, db;
  try { origin = resolveDeploymentOrigin(env); }
  catch { throw stopWith('ENDERECO_HTTPS_INVALIDO'); }
  try { db = new URL(env.BUNNY_DATABASE_URL?.trim()); }
  catch { throw stopWith('ENDERECO_BANCO_INVALIDO'); }
  if (!['https:', 'libsql:'].includes(db.protocol) ||
      !/^[a-z0-9]{26}-propostas-novo\.lite\.bunnydb\.net$/i.test(db.hostname) ||
      db.username || db.password || db.port || db.search || db.hash || !/^\/?$/.test(db.pathname)) {
    throw stopWith('ENDERECO_BANCO_INVALIDO');
  }
  const token = env.BUNNY_DATABASE_AUTH_TOKEN?.trim(), secret = env.PROPOSTAS_SESSION_SECRET?.trim();
  if (!token) throw stopWith('TOKEN_DO_BANCO_AUSENTE');
  if (!secret) throw stopWith('CHAVE_DE_SESSAO_AUSENTE');
  if (!/^[a-f0-9]{64,}$/i.test(secret)) throw stopWith('FORMATO_DA_CHAVE_DE_SESSAO_INVALIDO');
  return {origin, url: 'https://' + db.hostname.toLowerCase(), token, secret};
}

async function launch() {
  const cfg = configured(process.env);
  step = 'conexão com o banco';
  const client = createClient({ url: cfg.url, authToken: cfg.token });
  try {
    const { rows } = await client.execute("SELECT user_id FROM proposal_staff WHERE active=1 AND role='admin' LIMIT 1");
    if (!rows.length) throw stopWith('SEM_ADMINISTRADOR_ATIVO');
  } catch (error) {
    client.close();
    const status = error?.status ?? error?.statusCode ?? error?.cause?.status;
    if ([401,403].includes(status) || ['UNAUTHORIZED','AUTHORIZATION_FAILED','AUTH_INVALID_JWT','AUTH_JWT_EXPIRED'].includes(error?.code)) {
      throw stopWith('BANCO_RECUSOU_A_CREDENCIAL');
    }
    throw error;
  }
  step = 'inicialização do login e do site';
  const service = makeService({client, origin:cfg.origin, secret:cfg.secret, makeSnapshot:makePublicSnapshot});
  const renderer = spawn(process.execPath,['.output/server/index.mjs'],{
    env:{PATH:process.env.PATH, HOST:'127.0.0.1',PORT:'3819',NODE_ENV:'production',PROPOSTAS_UI_ORIGIN:cfg.origin}, stdio:'inherit',
  });
  const server = createInternalServer(service,{originalUi:true,requestOrigin:cfg.origin});
  let ending = false;
  const stop = (failed) => {
    if (ending) return;
    ending=true; if (failed) process.exitCode=1;
    renderer.kill('SIGTERM'); server.close(()=>client.close());
  };
  renderer.once('error',()=>stop(true)); renderer.once('exit',()=>stop(true));
  server.once('error',()=>stop(true));
  for (const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>stop(false));
  server.listen(8080,'0.0.0.0',()=>console.log('Sistema de propostas iniciado.'));
}

launch().catch(error=> {
  console.error('A cópia não iniciou: ' + (error?.diagnostic ?? step) + '. Nenhuma credencial exibida.');

  process.exitCode=1;
});
