import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProposalView } from '@/routes/proposta';
import { decodeProposal } from '@/lib/hotels';
import '@/styles.css';
import './pilot.css';

const client = new QueryClient();
const code = location.pathname.match(/^\/p\/([a-f0-9]{24})$/)?.[1];

function App() {
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<ReturnType<typeof decodeProposal>>(null);
  useEffect(() => {
    if (!code) return;
    fetch('/api/proposals/' + code)
      .then(async r => { if (!r.ok) throw Error(); return r.json(); })
      .then(v => { const data = decodeProposal(v.payload); if (!data) throw Error(); setProposal(data); })
      .catch(() => setMessage('Proposta de teste não encontrada.'));
  }, []);
  return <>
    <div className="pilot-banner">PILOTO INTERNO • Dados fictícios • Sem reserva ou envio</div>
    {code ? <section className="pilot-preview">{proposal ? <ProposalView p={proposal} /> : <p>{message || 'Carregando…'}</p>}</section> :
      <main className="pilot-form"><h1>Propostas na Bunny</h1>
      <p>Cria uma proposta fictícia de Pirenópolis e abre a tela original de visualização.</p>
      <form onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setMessage(''); setLink('');
        const form = e.currentTarget;
        const key = new FormData(form).get('key');
        try {
          const r = await fetch('/api/proposals', { method: 'POST', headers: { 'X-Pilot-Key': String(key) } });
          if (!r.ok) throw Error(r.status === 403 ? 'Senha do piloto incorreta.' : 'Não foi possível gravar no banco de teste.');
          const result = await r.json(); setLink('/p/' + result.code); form.reset();
        } catch (err) { setMessage(err instanceof Error ? err.message : 'Falha no teste.'); }
        finally { setBusy(false); }
      }}>
        <label>Senha temporária do piloto<input required type="password" name="key" autoComplete="off" /></label>
        <button disabled={busy}>{busy ? 'Salvando…' : 'Criar proposta fictícia'}</button>
      </form>
      {message && <p role="alert">{message}</p>}
      {link && <p><a href={link}>Abrir a visão do cliente</a></p>}</main>}
  </>;
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
