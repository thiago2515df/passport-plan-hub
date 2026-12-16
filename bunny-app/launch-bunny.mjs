import { spawn } from 'node:child_process';
import { createClient } from '@libsql/client';
import { makeService } from './core.mjs';
import { createInternalServer } from './internal-web.mjs';
import { makePublicSnapshot } from './generated/public-snapshot.mjs';

import { resolveDeploymentOrigin } from './bunny-deployment-origin.mjs';

function configured(env) {
  const publicOrigin = resolveDeploymentOrigin(env);
  const origin = new URL(publicOrigin);
  const db = new URL(env.BUNNY_DATABASE_URL);
  const validOrigin = origin.origin === publicOrigin &&
    origin.protocol === 'https:' && /^[a-z0-9-]+\.bunny\.run$/.test(origin.hostname) && !origin.port;
  const validDatabase = ['https:', 'libsql:'].includes(db.protocol) &&
    /^[a-z0-9]{26}-propostas-novo\.lite\.bunnydb\.net$/i.test(db.hostname) &&
    !db.username && !db.password && !db.port && !db.search && !db.hash && /^[\/]?$/.test(db.pathname);
  if (!validOrigin || !validDatabase || !env.BUNNY_DATABASE_AUTH_TOKEN ||
      !/^[a-f0-9]{64,}$/i.test(env.PROPOSTAS_SESSION_SECRET ?? '')) throw new Error('Invalid isolated deployment settings.');
  return {origin: origin.origin, url: 'https://' + db.hostname, token:env.BUNNY_DATABASE_AUTH_TOKEN, secret:env.PROPOSTAS_SESSION_SECRET};
}

async function launch() {
  const cfg = configured(process.env);
  const client = createClient({ url: cfg.url, authToken: cfg.token });
  const {rows} = await client.execute("SELECT user_id FROM proposal_staff WHERE active=1 AND role='admin' LIMIT 1");
  if (!rows.length) throw new Error('The new database has no active administrator.');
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

launch().catch(()=> {
  console.error('A cópia não iniciou: confira o endereço novo, o banco, a conta administrativa e o segredo de sessão.');
  process.exitCode=1;
});
