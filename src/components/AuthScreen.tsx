import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { requestSellerAccount } from "@/lib/settings.functions";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, Mail, Loader2, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { setSupabaseAccessCookie } from "@/integrations/supabase/auth-cookie";
import { useAccess } from "@/components/AccessProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AgencyLogo } from "@/components/AgencyLogo";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  return <Button variant="ghost" title="Sair" aria-label="Sair" className={compact ? "w-full justify-start px-2 [&_span]:hidden lg:[&_span]:inline" : undefined} disabled={busy} onClick={async () => {
    setBusy(true);
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    setSupabaseAccessCookie(null);
    if (!error) await navigate({ to: "/auth", replace: true });
    setBusy(false);
  }}><LogOut className="h-4 w-4" /><span>Sair</span></Button>;
}

export function AuthScreen() {
  const access = useAccess();
  const navigate = useNavigate();
  const [forgot, setForgot] = useState(false);
  const [register, setRegister] = useState(false);
  const registerSeller = useServerFn(requestSellerAccount);
  const [website, setWebsite] = useState("");
  const [sellerName, setSellerName] = useState("");
  const [sellerPhone, setSellerPhone] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("cadastro") === "1") setRegister(true);
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!access.loading && access.allowed) {
      void navigate({ to: "/pacotes", replace: true });
    }
  }, [access.loading, access.allowed, navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      if (register) {
        if (sellerName.trim().length < 2 || new TextEncoder().encode(password).length > 72) {
          setMessage("Confira o nome e o tamanho da senha."); return;
        }
        await registerSeller({ data: { email, password, name: sellerName, phone: sellerPhone, website } });
        setPassword(""); setRegister(false);
        setMessage("Sua conta será validada pelo administrador. Aguarde a aprovação para entrar.");
      } else if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage("Se o e-mail estiver cadastrado, você receberá um link para definir sua senha.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) { setMessage("Não foi possível entrar. Confira seu e-mail e sua senha e confirme seu acesso pelo e-mail."); return; }
        setSupabaseAccessCookie(data.session?.access_token);
        await navigate({ to: "/pacotes", replace: true });
      }
    } catch (error) { setMessage(register && error instanceof Error ? error.message : "Não foi possível concluir. Tente novamente em alguns instantes."); }
    finally { setBusy(false); }
  }
  return <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12 text-foreground"><div className="w-full max-w-sm">
    <div className="mb-10 flex justify-center"><AgencyLogo className="h-28 w-28 shadow-sm" /></div>
    <div className="mb-7 flex items-center gap-3"><LockKeyhole className="h-6 w-6 text-primary" /><h1 className="text-2xl font-bold">{register ? "Criar conta de vendedor" : forgot ? "Definir senha" : "Entrar no sistema"}</h1></div>
    {access.loading || access.allowed ? <Loader2 aria-label="Abrindo pacotes" className="mx-auto animate-spin" /> : <>
      {access.userId && <div className="mb-5"><p className="mb-3 text-sm text-destructive">Sua conta ainda não tem acesso ativo. Se acabou de se cadastrar, aguarde a validação pelo administrador.</p><SignOutButton /></div>}
      <form onSubmit={submit} className="space-y-5">{register && <>
        <p className="text-sm text-muted-foreground">O acesso só será liberado após a aprovação do administrador.</p><label hidden aria-hidden="true">Site<Input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label>
        <label className="block text-sm font-medium">Nome<Input className="mt-2" autoComplete="name" minLength={2} maxLength={100} required value={sellerName} onChange={e => setSellerName(e.target.value)} /></label>
        <label className="block text-sm font-medium">Telefone (opcional)<Input className="mt-2" type="tel" autoComplete="tel" maxLength={30} value={sellerPhone} onChange={e => setSellerPhone(e.target.value)} /></label>
      </>}<label className="block text-sm font-medium">E-mail<Input className="mt-2" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      {!forgot && <label className="block text-sm font-medium">Senha<Input className="mt-2" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 12 : undefined} maxLength={register ? 72 : undefined} required value={password} onChange={e => setPassword(e.target.value)} /></label>}
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      <Button disabled={busy} className="w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : forgot ? <Mail className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}{register ? "Enviar cadastro" : forgot ? "Enviar link por e-mail" : "Entrar"}</Button>
      {!register && !forgot && !access.userId && <Button variant="outline" className="w-full" type="button" disabled={busy} onClick={() => { setRegister(true); setPassword(""); setMessage(""); }}>Criar conta</Button>}
      <Button variant="ghost" className="w-full" type="button" disabled={busy} onClick={() => { if (register) setRegister(false); else setForgot(!forgot); setPassword(""); setMessage(""); }}>{register || forgot ? "Voltar para entrar" : "Esqueci minha senha"}</Button></form>
    </>}
  </div></main>;
}