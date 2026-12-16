const by = (id) => document.getElementById(id);
let current = null;
async function api(route, method = 'GET', data) {
  const response = await fetch(route, { method, credentials: 'same-origin', cache: 'no-store',
    headers: data === undefined ? {} : { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data) });
  if (!response.ok) {
    if (response.status === 401) throw new Error('Confira o e-mail e a senha ou entre novamente.');
    if (response.status === 429) throw new Error('Muitas tentativas. Aguarde e tente novamente.');
    if (response.status === 409) throw new Error('O rascunho mudou em outra janela. Abra ele de novo antes de salvar.');
    throw new Error('Não consegui concluir. Confira os campos e tente novamente.');
  }
  return response.json();
}
const say = (text) => { by('status').textContent = text; };
function resetEditor() {
  current = null;
  by('editor').reset();
  by('editor-label').textContent = 'Criar proposta';
}
function showLogin() {
  by('workspace').hidden = true;
  by('login').hidden = false;
  by('drafts').replaceChildren();
  resetEditor();
}
async function list() {
  const { propostas } = await api('/api/propostas');
  const ul = by('drafts');
  ul.replaceChildren();
  if (!propostas.length) {
    const li = document.createElement('li'); li.textContent = 'Ainda não há rascunhos.'; ul.append(li);
  }
  for (const item of propostas) {
    const li = document.createElement('li');
    const button = document.createElement('button'); button.type = 'button'; button.textContent = item.title;
    button.addEventListener('click', async () => {
      try {
        const row = await api('/api/propostas/' + encodeURIComponent(item.id));
        current = { id: row.id, updated_at: row.updated_at };
        for (const [name, value] of Object.entries({ title: row.title, ...row.payload, amount: row.payload.total_cents / 100 })) {
          const field = by('editor').elements.namedItem(name);
          if (field) field.value = String(value);
        }
        by('editor-label').textContent = 'Editar rascunho';
        say('');
      } catch (e) { say(e.message); }
    });
    li.append(button); ul.append(li);
  }
}
async function showWorkspace() {
  await api('/api/equipe/eu'); await list();
  by('login').hidden = true; by('workspace').hidden = false;
}
by('signin').addEventListener('submit', async (e) => {
  e.preventDefault(); const form = e.currentTarget; const button = form.querySelector('button');
  button.disabled = true; say('');
  try {
    await api('/api/auth/sign-in/email', 'POST', Object.fromEntries(new FormData(form)));
    await showWorkspace();
  } catch (err) { say(err.message); }
  finally { form.reset(); button.disabled = false; }
});
by('logout').addEventListener('click', async () => {
  try { await api('/api/auth/sign-out', 'POST', {}); showLogin(); say('Sessão encerrada.'); }
  catch (err) { say(err.message); }
});
by('new').addEventListener('click', () => { resetEditor(); say(''); });
by('editor').addEventListener('submit', async (e) => {
  e.preventDefault(); const form = e.currentTarget; const button = form.querySelector('button');
  button.disabled = true;
  try {
    const { title, amount, travelers, ...rest } = Object.fromEntries(new FormData(form));
    const payload = { ...rest, travelers: Number(travelers), total_cents: Math.round(Number(amount) * 100) };
    const id = current?.id;
    const row = await api('/api/propostas' + (id ? '/' + encodeURIComponent(id) : ''), id ? 'PATCH' : 'POST',
      { title, payload, ...(current ? { updated_at: current.updated_at } : {}) });
    current = { id: row.id, updated_at: row.updated_at };
    by('editor-label').textContent = 'Editar rascunho'; await list();
    say('Rascunho salvo no banco novo. Nenhum link foi enviado.');
  } catch (err) { say(err.message); }
  finally { button.disabled = false; }
});
showWorkspace().catch(() => showLogin());
