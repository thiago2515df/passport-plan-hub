import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users, Settings, ShieldCheck, History, Plus, Save, Pencil, Loader2, Search, Plane, FileText, Bus, LockKeyhole, X, Trash2, CreditCard, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ManagementNav } from "@/components/ManagementNav";
import { useAccess } from "@/components/AccessProvider";
import { activateSeller, approveSellerRequest, createSeller, getSellerRequests, deleteSeller, saveSettings, updateSeller } from "@/lib/settings.functions";
import { getSettingsClient } from "@/lib/client-dashboard";
import { decodeProposal } from "@/lib/hotels";
import { COMMISSION_MIGRATION_REQUIRED, COMMISSION_UNAVAILABLE } from "@/lib/commission-rules";
import { emptyCommissions } from "@/lib/package-pricing";
import { CommissionFields, CommissionSettings } from "@/components/CommissionSettings";
import { PasshubDataSettings } from "@/components/PasshubDataSettings";
import { PaymentRulesSettings } from "@/components/PaymentRulesSettings";
import { supabase } from "@/integrations/supabase/client";
import { AgencyLogo } from "@/components/AgencyLogo";

export const Route = createFileRoute("/_authenticated/configuracoes")({ head: () => ({ meta: [
  { title: "Configurações e vendedores — Excursão Brasília" }, { name: "description", content: "Administração de vendedores, permissões e configurações da Excursão Brasília." },
  { name: "robots", content: "noindex, nofollow" },
  { property: "og:title", content: "Configurações — Excursão Brasília" }, { property: "og:description", content: "Gerenciamento de acessos e configurações da agência." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
] }), component: SettingsPage });

const tabs = [{ id: "people", label: "Vendedores", icon: Users }, { id: "agency", label: "Agência", icon: Settings }, { id: "proposals", label: "Propostas", icon: FileText }, { id: "activity", label: "Atividades", icon: History }, { id: "security", label: "Segurança", icon: ShieldCheck }, { id: "payments", label: "Pagamentos", icon: CreditCard }, { id: "passhub-data", label: "API PassHub", icon: LockKeyhole }] as const;
const rights = [{ key: "search_hotels", label: "Buscar hotéis", icon: Search }, { key: "search_flights", label: "Buscar voos", icon: Plane }, { key: "create_proposals", label: "Criar propostas", icon: FileText }, { key: "manage_transport", label: "Adicionar transporte", icon: Bus }] as const;
const initial = { requestId: "", id: "", name: "", email: "", phone: "", password: "", active: false, commissions: emptyCommissions, permissions: { search_hotels: true, search_flights: true, create_proposals: true, manage_transport: true } };

function SettingsPage() {
  const access = useAccess();
  const queryClient = useQueryClient();
  const create = useServerFn(createSeller);
  const activate = useServerFn(activateSeller);
  const update = useServerFn(updateSeller);
  const listRequests = useServerFn(getSellerRequests);
  const approveRequest = useServerFn(approveSellerRequest);
  const remove = useServerFn(deleteSeller);
  const save = useServerFn(saveSettings);
  const settingsQuery = useQuery({ queryKey: ["settings", access.userId], queryFn: () => getSettingsClient(), enabled: access.admin, retry: false });
  const data = { ...settingsQuery, data: access.admin ? settingsQuery.data : undefined };
  const [tab, setTab] = useState<string>("people");
  const requests = useQuery({ queryKey: ["seller-pending-requests", access.userId], queryFn: () => listRequests(), enabled: !!access.admin, staleTime: 0 });
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(initial);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [agency, setAgency] = useState<{ agency_name: string; whatsapp: string; logo_url: string | null } | null>(null);
  const people = data.data?.people ?? [];
  const sellers = people.filter(p => data.data?.rights.some(r => r.user_id === p.id));
  const team = people.filter(p => sellers.some(seller => seller.id === p.id) || p.id === access.userId);
  const editingAdministrator = access.admin && form.id === access.userId;
  const agencyValues = agency ?? {
    agency_name: data.data?.settings?.agency_name ?? "Excursão Brasília",
    whatsapp: data.data?.settings?.whatsapp ?? "5561992267062",
    logo_url: data.data?.settings?.logo_url ?? null,
  };

  const uploadLogo = async (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setMessage("Use uma imagem PNG, JPG ou WEBP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage("A logo deve ter no máximo 5 MB.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const path = "agency/logo";
      const { error: uploadError } = await supabase.storage
        .from("agency-branding")
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage.from("agency-branding").getPublicUrl(path);
      const logo_url = `${publicData.publicUrl}?v=${Date.now()}`;
      const next = { ...agencyValues, logo_url };
      await save({ data: next });
      setAgency(next);
      await Promise.all([
        data.refetch(),
        queryClient.invalidateQueries({ queryKey: ["agency-brand"] }),
      ]);
      setMessage("Logo atualizada com sucesso.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível enviar a logo.");
    } finally {
      setBusy(false);
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (form.requestId) {
        await approveRequest({ data: { id: form.requestId, permissions: form.permissions, commissions: form.commissions } });
        setEditing(false); setForm(initial); setMessage("Cadastro aprovado. O vendedor já pode entrar.");
        await Promise.all([data.refetch(), requests.refetch()]); return;
      }
      if (form.id) await update({ data: { id: form.id, name: form.name, phone: form.phone, active: form.active, permissions: form.permissions, password: form.password } });
      else await create({ data: { name: form.name, phone: form.phone, email: form.email, active: form.active, redirectTo: form.password ? undefined : `${window.location.origin}/reset-password`, permissions: form.permissions, password: form.password, commissions: form.commissions } });
      setEditing(false); setForm(initial); setMessage(!form.active ? (form.id ? "Vendedor atualizado. O acesso está desativado." : "Vendedor cadastrado. Ative o acesso quando quiser liberar a entrada.") : form.id ? "Vendedor atualizado. O acesso está ativo." : form.password ? "Vendedor cadastrado e ativo. Ele já pode entrar com o e-mail e a senha." : "Vendedor cadastrado. Um convite foi enviado por e-mail."); await data.refetch();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível salvar."); } finally { setBusy(false); }
  };
  return <div className="workspace-layout flex min-h-screen bg-background text-foreground"><ManagementNav current="settings" />
    <main className="mx-auto min-w-0 w-full max-w-6xl px-4 py-8 sm:px-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><div className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Administração</div><h1 className="text-3xl font-bold">Configurações</h1></div><span className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck className="h-4 w-4" />Área do administrador</span></div>
      <div className="mb-8 flex gap-1 overflow-x-auto border-b border-border pb-3">{tabs.map(t => <Button key={t.id} variant={tab === t.id ? "secondary" : "ghost"} onClick={() => setTab(t.id)}><t.icon className="h-4 w-4" />{t.label}</Button>)}</div>
      {message && <p role="status" className="mb-5 rounded-lg border border-border bg-secondary p-3 text-sm">{message}</p>}
      {!access.admin && <div className="mb-8 flex items-start gap-3 border-l-4 border-primary bg-secondary p-5"><LockKeyhole className="mt-1 h-5 w-5 shrink-0" /><div><h2 className="font-semibold">{access.loading ? "Verificando acesso…" : "Acesso administrativo pendente"}</h2><p className="mt-1 text-sm text-muted-foreground">Somente o administrador pode criar vendedores e alterar permissões.</p></div></div>}
      {data.isError && <p role="alert" className="mb-4 text-destructive">{data.error instanceof Error ? data.error.message : "Não foi possível carregar os vendedores."}<Button variant="ghost" onClick={() => data.refetch()}>Tentar novamente</Button></p>}
      {data.data?.commissionIssue && <p role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{data.data.commissionIssue === "migration_required" ? COMMISSION_MIGRATION_REQUIRED : COMMISSION_UNAVAILABLE} Os vendedores continuam disponíveis para consulta e gerenciamento.</p>}
      {data.data?.warnings?.map(warning => <p key={warning} role="status" className="mb-3 text-sm text-muted-foreground">{warning}</p>)}
      {data.isPending && access.admin && <p role="status" className="mb-4 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carregando vendedores…</p>}
      {tab === "people" && <section>
        <div className="mb-6 grid grid-cols-3 divide-x divide-border border-y border-border py-5">{[["Vendedores", data.data ? sellers.length : "—"], ["Ativos", data.data ? sellers.filter(p => p.active).length : "—"], ["Suspensos", data.data ? sellers.filter(p => !p.active).length : "—"]].map(([label, count]) => <div key={label} className="px-3"><p className="text-2xl font-bold">{count}</p><p className="text-sm text-muted-foreground">{label}</p></div>)}</div>
        <div className="mb-5 flex flex-wrap justify-between gap-3"><h2 className="text-xl font-semibold">Equipe de vendas</h2><Button disabled={!access.admin || !data.data || !!data.data.commissionIssue} onClick={() => { setForm(initial); setEditing(true); }}><Plus className="h-4 w-4" />Novo vendedor</Button></div>
        <section className="mb-5 rounded-lg border p-4">
          <h3 className="font-semibold">Pedidos de cadastro</h3>
          <p className="my-2 text-sm text-muted-foreground">Confira o e-mail diretamente com o vendedor antes de validar a conta.</p>
          {requests.isError ? <Button variant="outline" onClick={() => void requests.refetch()}>Tentar carregar pedidos novamente</Button> : requests.isPending ? <p>Carregando pedidos…</p> : requests.data?.requests.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum pedido pendente.</p> : null}
          {requests.data?.truncated && <p role="alert">Há mais cadastros para consultar. A lista abaixo pode estar incompleta.</p>}
          {requests.data?.requests.map(person => <div key={person.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-3">
            <div><p>{person.name}</p><p className="break-all text-sm text-muted-foreground">{person.email}{person.phone ? " · " + person.phone : ""}</p></div>
            <Button variant="outline" disabled={busy || !!data.data?.commissionIssue} onClick={() => {
              setForm({ ...initial, requestId: person.id, name: person.name, email: person.email, phone: person.phone });
              setEditing(true);
            }}>Validar cadastro</Button>
          </div>)}
        </section>
        <Input aria-label="Buscar vendedor" placeholder="Buscar por nome ou e-mail" value={query} onChange={e => setQuery(e.target.value)} className="mb-4 max-w-sm" />

        {data.data && team.length === 0 && <div className="border-y border-border py-12 text-center"><Users className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><h3 className="font-semibold">Nenhum vendedor cadastrado</h3></div>}
        <div className="divide-y divide-border">{team.filter(p => `${p.name} ${p.email}`.toLowerCase().includes(query.toLowerCase())).map(p => <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold">{p.name || "Vendedor"}{p.id === access.userId && <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-primary"><ShieldCheck className="h-3 w-3" />Administrador</span>}</p><p className="text-sm text-muted-foreground break-all">{p.email} · {p.phone || "Sem telefone"}</p><p className="mt-1 text-xs text-muted-foreground">{data.data?.proposals.filter(x => x.owner_id === p.id).length ?? 0} propostas</p></div><div className="flex flex-wrap items-center gap-3"><span className="text-xs text-muted-foreground">{data.data?.commissions.some(c => c.user_id === p.id && c.configured_at) ? "Comissões confirmadas" : "Comissões pendentes · pesquisas bloqueadas"}</span><span className={p.active ? "text-sm text-primary" : "text-sm text-muted-foreground"}>{p.active ? "Ativo" : "Suspenso"}</span>{!p.active && p.id !== access.userId && <Button disabled={busy} onClick={async () => {
          setBusy(true); setMessage("");
          try { await activate({ data: { id: p.id } }); setMessage("Vendedor ativado. Ele já pode entrar."); await data.refetch(); }
          catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível ativar o vendedor."); }
          finally { setBusy(false); }
        }}>Ativar vendedor</Button>}<Button variant="outline" onClick={() => { const r = data.data?.rights.find(x => x.user_id === p.id); setForm({ ...initial, id: p.id, name: p.name, email: p.email, phone: p.phone, password: "", active: p.active, permissions: r ? { search_hotels: r.search_hotels, search_flights: r.search_flights, create_proposals: r.create_proposals, manage_transport: r.manage_transport } : initial.permissions }); setEditing(true); }}><Pencil className="h-4 w-4" />Gerenciar</Button></div></div>)}</div>
      </section>}
      {tab === "agency" && <section className="max-w-xl">
        <h2 className="mb-6 text-xl font-semibold">Dados da agência</h2>
        <div className="mb-7">
          <p className="mb-3 text-sm font-medium">Logo da agência</p>
          <label className="group relative inline-block cursor-pointer rounded-full" title="Clique para trocar a logo">
            <AgencyLogo logoUrl={agencyValues.logo_url} className="h-28 w-28 ring-2 ring-border shadow-sm" />
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 text-white transition group-hover:bg-black/35">
              <Upload className="h-7 w-7 opacity-0 transition group-hover:opacity-100" />
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              disabled={!access.admin || busy}
              onChange={e => { void uploadLogo(e.target.files?.[0]); e.currentTarget.value = ""; }}
            />
          </label>
          <p className="mt-2 text-xs text-muted-foreground">Clique no círculo para enviar uma nova logo. PNG, JPG ou WEBP, até 5 MB.</p>
        </div>
        <form onSubmit={async e => { e.preventDefault(); setBusy(true); try { await save({ data: agencyValues }); setMessage("Configurações salvas."); await data.refetch(); await queryClient.invalidateQueries({ queryKey: ["agency-brand"] }); } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível salvar."); } finally { setBusy(false); } }} className="space-y-5">
          <label className="block text-sm">Nome da agência<Input className="mt-2" required value={agencyValues.agency_name} onChange={e => setAgency({ ...agencyValues, agency_name: e.target.value })} /></label>
          <label className="block text-sm">WhatsApp (com código do país)<Input className="mt-2" required inputMode="tel" pattern="[0-9]{10,15}" value={agencyValues.whatsapp} onChange={e => setAgency({ ...agencyValues, whatsapp: e.target.value.replace(/\D/g, "") })} /></label>
          <Button disabled={!access.admin || busy}><Save className="h-4 w-4" />Salvar alterações</Button>
        </form>
      </section>}
      {tab === "proposals" && <section><h2 className="mb-5 text-xl font-semibold">Propostas da equipe</h2><div className="divide-y divide-border">{data.data?.proposals.map(row => { const p = decodeProposal(row.payload); return <div key={row.code} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold">{p?.s.cliente || "Cliente"} · {p?.s.destino || "Proposta"}</p><p className="text-sm text-muted-foreground">{people.find(x => x.id === row.owner_id)?.name || "Proposta anterior ao cadastro de vendedores"} · {new Date(row.created_at).toLocaleDateString("pt-BR")}</p></div><Button variant="outline" asChild><a href={`/p/${row.code}`} target="_blank" rel="noreferrer">Ver proposta</a></Button></div>; })}</div>{!data.data?.proposals.length && <p className="py-10 text-muted-foreground">Nenhuma proposta disponível.</p>}</section>}
      {tab === "activity" && <section><h2 className="mb-5 text-xl font-semibold">Histórico de alterações</h2>{data.data?.activities.map(a => <div key={a.id} className="border-b border-border py-4"><p className="font-medium">{a.action}</p><p className="text-sm text-muted-foreground">{people.find(p => p.id === a.actor_id)?.name || "Administrador"}{a.target_id ? ` · ${people.find(p => p.id === a.target_id)?.name || "Vendedor"}` : ""} · {new Date(a.created_at).toLocaleString("pt-BR")}</p></div>)}{!data.data?.activities.length && <p className="py-10 text-muted-foreground">Nenhuma atividade registrada.</p>}</section>}
      {tab === "payments" && <PaymentRulesSettings admin={access.admin} />}
      {tab === "passhub-data" && <PasshubDataSettings admin={access.admin} />}
      {tab === "security" && <section className="max-w-2xl"><h2 className="mb-5 text-xl font-semibold">Controle de acesso</h2>{[["Cadastro de vendedores", "Somente administrador"], ["Visibilidade do vendedor", "Somente as próprias propostas"], ["Comissões", "Definidas somente pelo administrador"], ["Pesquisas", "Exigem comissões confirmadas"], ["Página de login", "Ativa"], ["Confirmação de e-mail", "Obrigatória"], ["Integrações", "PassHub · hospedagem e aéreo"], ["Passagens", "Arquivos privados"]].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-2 border-b border-border py-4"><span>{label}</span><span className="text-sm text-muted-foreground">{value}</span></div>)}</section>}
    </main>
    {editing && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-background/90 p-4"><div role="dialog" aria-modal="true" aria-label={editingAdministrator ? "Gerenciar administrador" : form.requestId ? "Validar cadastro" : form.id ? "Gerenciar vendedor" : "Novo vendedor"} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-border bg-card p-6 shadow-lg"><div className="mb-6 flex justify-between"><h2 className="text-xl font-semibold">{editingAdministrator ? "Thiago · Administrador" : form.id ? "Gerenciar vendedor" : "Novo vendedor"}</h2><Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => setEditing(false)}><X className="h-4 w-4" /></Button></div>{editingAdministrator ? <CommissionSettings userId={form.id} title="Minhas comissões" /> : <form onSubmit={submit} className="space-y-4"><label className="block text-sm">Nome<Input autoFocus required disabled={!!form.requestId} minLength={2} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label><label className="block text-sm">E-mail<Input type="email" required disabled={!!form.id || !!form.requestId} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label className="block text-sm">Telefone<Input type="tel" disabled={!!form.requestId} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>{!form.requestId && <label className="block text-sm">{form.id ? "Nova senha de acesso" : "Senha de acesso"}<Input type="password" autoComplete="new-password" minLength={8} maxLength={72} required={!form.id && !form.active} placeholder={form.id ? "Deixe em branco para manter a atual" : form.active ? "Em branco: envia convite por e-mail" : "Defina uma senha inicial"} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /><span className="mt-1 block text-xs text-muted-foreground">Mínimo de 8 caracteres. A senha não é exibida nem recuperada pelo painel.</span></label>}{form.id ? <CommissionSettings key={form.id} userId={form.id} /> : <section className="border-t border-border pt-4"><h3 className="mb-3 font-semibold">Comissões do vendedor</h3><CommissionFields value={form.commissions} onChange={commissions => setForm({ ...form, commissions })} /><p className="mt-2 text-xs text-muted-foreground">Estas regras e permissões valem quando você liberar o acesso.</p></section>}<h3 className="pt-3 font-semibold">Permissões</h3>{rights.map(r => <label key={r.key} className="flex items-center justify-between gap-3 border-b border-border py-2"><span className="flex items-center gap-2 text-sm"><r.icon className="h-4 w-4" />{r.label}</span><Switch checked={form.permissions[r.key]} onCheckedChange={v => setForm({ ...form, permissions: { ...form.permissions, [r.key]: v } })} /></label>)}{!form.requestId && <label className="flex items-center justify-between py-3">Acesso ativo<Switch checked={form.active} onCheckedChange={active => setForm({ ...form, active })} /></label>}<Button className="w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{form.requestId ? "Aprovar e liberar acesso" : form.id ? "Salvar vendedor" : "Criar conta"}</Button>{form.id && <Button type="button" variant="destructive" className="w-full" disabled={busy} onClick={async () => { if (!window.confirm(`Excluir ${form.name || "este vendedor"}? Essa ação não pode ser desfeita.`)) return; setBusy(true); try { await remove({ data: { id: form.id } }); setEditing(false); setForm(initial); setMessage("Vendedor excluído."); await data.refetch(); } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível excluir."); } finally { setBusy(false); } }}><Trash2 className="h-4 w-4" />Excluir vendedor</Button>}</form>}</div></div>}
  </div>;
}