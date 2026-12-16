import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const work = await mkdtemp(join(tmpdir(), 'bunny-test-'));
const server = spawn('python3',['pilots/bunny/server.py','--local',join(work,'local.db'),'--port','3817']);
const root = 'http://127.0.0.1:3817';
const sleep = n => new Promise(resolve => setTimeout(resolve,n));
let log = '', key;
server.stdout.on('data',x => log+=x);
server.stderr.on('data',x => process.stderr.write(x));
try {
  for(let i=0;i<50;i++){key=log.match(/Senha temporária do piloto: (\S+)/)?.[1];if(key)break;await sleep(50);}
  assert.ok(key);
  assert.equal((await fetch(root+'/api/proposals',{method:'POST',headers:{Origin:root}})).status,403);
  assert.equal((await fetch(root+'/api/proposals',{method:'POST',headers:{Origin:'https://example.org','X-Pilot-Key':key}})).status,403);
  const dir='pilots/bunny/dist/assets';
  const js=await readFile(join(dir,(await readdir(dir)).find(x=>x.endsWith('.js'))),'utf8');
  const windows=[];
  try {
    async function open(path) {
      const response=await fetch(root+path);assert.equal(response.status,200);
      const dom=new JSDOM(await response.text(), {url:root+path,runScripts:'outside-only',pretendToBeVisual:true});
      windows.push(dom.window);
      dom.window.fetch=(url,opts)=>fetch(new URL(url,root),{...opts,headers:{...opts?.headers,Origin:root}});
      dom.window.eval(js);return dom.window;
    }
    async function waitFor(check) {for(let i=0;i<60;i++){const value=check();if(value)return value;await sleep(50);}assert.fail('Tela não respondeu');}
    const team=await open('/');
    const input=await waitFor(()=>team.document.querySelector('input'));
    input.value=key;
    team.document.querySelector('form').dispatchEvent(new team.Event('submit',{bubbles:true,cancelable:true}));
    const link=await waitFor(()=>team.document.querySelector('a[href^="/p/"]'));
    const guest=await open(link.getAttribute('href'));
    await waitFor(()=>guest.document.body.textContent.includes('Hotel demonstração'));
    assert.ok(guest.document.body.textContent.includes('Pirenópolis'));
    assert.ok(!guest.document.querySelector('input[name="key"]'));
    const api='/api/proposals/'+link.href.split('/').at(-1);
    assert.equal((await fetch(root+api,{method:'POST',headers:{Origin:root,'X-Pilot-Key':key}})).status,404);
    console.log('Passou: bloqueio sem senha, bloqueio outra origem, criação pela tela, leitura pela tela original, sem edição pela visão do cliente.');
  } finally { windows.forEach(w=>w.close()); }
} finally {
  server.kill();
  await rm(work,{recursive:true,force:true});
}
