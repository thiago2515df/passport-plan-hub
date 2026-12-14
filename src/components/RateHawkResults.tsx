import { useState } from "react";
import type { ReactNode } from "react";
import type { RateHawkQuote } from "@/lib/ratehawk-quotes";

export function RateHawkResults({ result, loading, onSearch, onSelect, selected, renderPreview }: {
  result?: { sandbox: boolean; quotes: RateHawkQuote[]; error?: string };
  loading: boolean;
  onSearch: () => void;
  onSelect: (quote: RateHawkQuote) => void;
  selected: string[];
  renderPreview?: (quote: RateHawkQuote) => ReactNode;
}) {
  const [preview, setPreview] = useState<RateHawkQuote>();
  const activePreview = result?.sandbox && preview && result.quotes.includes(preview) ? preview : undefined;
  return <section aria-label="Cotações RateHawk" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">Cotações de hospedagem. A reserva é feita manualmente na RateHawk.</p>
      <button type="button" onClick={() => { setPreview(undefined); onSearch(); }} disabled={loading} className="rounded-lg border px-3 py-2 text-sm font-semibold">Consultar tarifas</button>
    </div>
    {loading && <p role="status" className="text-sm">Consultando a RateHawk…</p>}
    {result?.error && <p role="alert" className="rounded-lg border p-3 text-sm">{result.error}</p>}
    {result?.sandbox && !result.error && <p className="rounded-lg border border-amber-400 p-3 text-sm">Modo teste: a busca usa o Conrad Los Angeles, não o destino da proposta. Valores fictícios em USD, apenas para prévia interna.</p>}
    {activePreview && <aside className="rounded-xl border border-primary p-4" aria-label="Prévia interna da hospedagem">
      <strong>Prévia da hospedagem · não enviada</strong>
      <p>{activePreview.name}</p><p className="text-sm">{activePreview.room || "Quarto não especificado"} · {activePreview.currency} {activePreview.amount.toFixed(2)}</p>
      <button type="button" onClick={() => setPreview(undefined)} className="mt-2 text-sm underline">Remover da prévia</button>
      {renderPreview?.(activePreview)}
    </aside>}
    {result && !result.error && !result.quotes.length && <p className="text-sm">Nenhuma tarifa retornada para estas datas e hóspedes.</p>}
    {result?.quotes.map(q => <article key={q.id} className="space-y-1 rounded-xl border bg-card p-4">
      <h2 className="font-semibold">{q.name}</h2>
      {q.address && <p className="text-sm text-muted-foreground">{q.address}</p>}
      <p className="text-sm">{q.room || "Quarto não especificado"}</p>
      <p className="font-semibold">{new Intl.NumberFormat("pt-BR", { style: "currency", currency: q.currency }).format(q.amount)} <span className="text-sm font-normal">pela estadia</span></p>
      <p className="text-xs text-muted-foreground">Refeição: {q.meals || "a confirmar"} · Cancelamento: {q.cancellationKnown ? "consulte o prazo abaixo" : "confira no fornecedor"}</p>
      {q.freeCancellationBefore && <p className="text-xs">Prazo informado pela RateHawk: {q.freeCancellationBefore}</p>}
      <p className="text-xs text-muted-foreground">Confira impostos e disponibilidade no fornecedor.</p>
      {q.taxes.filter(t => t.included === false && t.amount && t.currency).map((t, i) => <p key={i} className="text-xs">Taxa à parte informada: {t.currency} {t.amount}</p>)}
      <button type="button" className="mt-2 rounded-lg border px-3 py-2 text-sm font-semibold" disabled={!result.sandbox && selected.includes("ratehawk-" + q.id)} onClick={() => result.sandbox ? setPreview(q) : onSelect(q)}>
        {result.sandbox ? (activePreview === q ? "Na prévia" : "Ver na prévia") : selected.includes("ratehawk-" + q.id) ? "Adicionado" : "Adicionar à proposta"}
      </button>
    </article>)}
  </section>;
}

