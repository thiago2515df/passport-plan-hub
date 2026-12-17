import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { commissionsSchema, COMMISSION_MIGRATION_REQUIRED, COMMISSION_UNAVAILABLE } from "@/lib/commission-rules";
import { acceptanceSchema } from "@/lib/proposal-acceptance";
import { paymentRulesSchema, DEFAULT_PAYMENT_RULES } from "@/lib/payment-rules";

const permissions = z.object({ search_hotels: z.boolean(), search_flights: z.boolean(), create_proposals: z.boolean(), manage_transport: z.boolean() });
const seller = z.object({ name: z.string().trim().min(2).max(100), phone: z.string().trim().max(30), email: z.string().trim().toLowerCase().email().max(200), permissions });
const setupRedirect = z.string().url().refine(value => {
  const url = new URL(value);
  return url.pathname === "/reset-password" && !url.search && !url.hash && ["https://propostabsb.excursaobrasilia.com.br", "https://passport-plan-hub.lovable.app", "https://id-preview--ddd66a00-5f11-4b98-aeb8-15d4f4b34f1b.lovable.app", "http://localhost:8080"].includes(url.origin);
}, "Endereço de ativação inválido.");

export const getAgencyContact = createServerFn({ method: "GET" }).handler(async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) return null;
  const client = createClient(url, key, { auth: { persistSession: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  } } });
  const { data, error } = await client.rpc("agency_contact");
  if (error || !data || typeof data !== "object") return null;
  return {
    agency_name: typeof data.agency_name === "string" ? data.agency_name : "Excursão Brasília",
    whatsapp: typeof data.whatsapp === "string" && /^\d{10,15}$/.test(data.whatsapp) ? data.whatsapp : "5561992267062",
    logo_url: typeof data.logo_url === "string" && data.logo_url.trim() ? data.logo_url : null,
  };
});

export const getAccess = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: profile } = await context.supabase.from("profiles").select("id,name,phone,email,active").eq("id", context.userId).maybeSingle();
  const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "seller" });
  return { profile, admin: !!admin, allowed: !!(admin || (allowed && profile?.active === true)) };
});

export const getSettings = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { assertAdmin } = await import("./access.server");
  await assertAdmin(context.supabase, context.userId);
  const { readCommissionOverview } = await import("./commissions.server");
  const [people, rights, settings, activities, proposals, commissions] = await Promise.all([
    context.supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    context.supabase.from("seller_permissions").select("*"),
    context.supabase.from("system_settings").select("*").eq("id", 1).maybeSingle(),
    context.supabase.from("access_activity").select("*").order("created_at", { ascending: false }).limit(50),
    context.supabase.from("proposals").select("code,owner_id,created_at,payload").order("created_at", { ascending: false }).limit(200),
    readCommissionOverview(context.supabase),
  ]);
  if (people.error || rights.error) throw new Error("Não foi possível consultar os vendedores. Tente novamente para carregar os cadastros.");
  return {
    people: people.data ?? [], rights: rights.data ?? [],
    settings: settings.error ? null : settings.data,
    activities: activities.error ? [] : activities.data ?? [],
    proposals: proposals.error ? [] : proposals.data ?? [],
    commissions: commissions.records.map(record => ({ user_id: record.userId, configured_at: record.settings.configured ? record.settings.updatedAt : null })),
    commissionIssue: commissions.issue,
    warnings: [settings.error && "Não foi possível carregar os dados da agência.", activities.error && "Não foi possível carregar as atividades.", proposals.error && "Não foi possível carregar o histórico de propostas."].filter((value): value is string => !!value),
  };
});

const password = z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(72).optional().or(z.literal("").transform(() => undefined));

export const createSeller = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => seller.extend({
    redirectTo: setupRedirect.optional(), password, active: z.boolean().default(false), commissions: commissionsSchema,
  }).refine(data => !!data.password || (data.active && !!data.redirectTo), {
    message: "Defina uma senha para cadastrar o vendedor sem liberar o acesso.",
  }).parse(d))
  .handler(async ({ context, data }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { readCommissionSettings } = await import("./commissions.server");
    const commissionStorage = await readCommissionSettings(context.supabase, context.userId);
    if (commissionStorage.issue === "migration_required") throw new Error(COMMISSION_MIGRATION_REQUIRED);
    if (commissionStorage.issue === "unavailable") throw new Error(COMMISSION_UNAVAILABLE);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = data.password
      ? await supabaseAdmin.auth.admin.createUser({ email: data.email, password: data.password, email_confirm: data.active, app_metadata: { seller_manual_password: true } })
      : await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, { redirectTo: data.redirectTo });
    if (error || !created?.user) throw new Error("Não foi possível criar a conta. Verifique se o e-mail já está cadastrado ou tente uma senha mais forte.");
    const id = created.user.id;
    if (!data.active) {
      const { error: banError } = await supabaseAdmin.auth.admin.updateUserById(id, { ban_duration: "876000h" });
      if (banError) {
        await supabaseAdmin.auth.admin.deleteUser(id);
        throw new Error("Não foi possível cadastrar o vendedor com o acesso desativado.");
      }
    }
    const results = await Promise.all([
      supabaseAdmin.from("profiles").update({ name: data.name, phone: data.phone, active: data.active }).eq("id", id).select("id").single(),
      supabaseAdmin.from("user_roles").insert({ user_id: id, role: "seller" }),
      supabaseAdmin.from("seller_permissions").insert({ user_id: id, ...data.permissions }),
      context.supabase.from("seller_commissions").insert({ user_id: id, hotel_kind: data.commissions.hotel.kind, hotel_value: data.commissions.hotel.value, air_kind: data.commissions.air.kind, air_value: data.commissions.air.value, bus_kind: data.commissions.bus.kind, bus_value: data.commissions.bus.value }),
    ]);
    if (results.some(r => r.error)) { await supabaseAdmin.auth.admin.deleteUser(id); throw new Error("Não foi possível salvar o vendedor."); }
    await supabaseAdmin.from("access_activity").insert({ actor_id: context.userId, target_id: id, action: !data.active ? "Vendedor criado com acesso desativado" : data.password ? "Vendedor criado com acesso ativo" : "Vendedor convidado" });
    return { id, invited: !data.password, active: data.active };
  });

export const updateSeller = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid(), name: z.string().trim().min(2).max(100), phone: z.string().max(30), active: z.boolean(), permissions, password }).parse(d))
  .handler(async ({ context, data }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: targetAdmin, error: roleError } = await supabaseAdmin.from("user_roles").select("user_id").eq("user_id", data.id).eq("role", "admin").maybeSingle();
    if (roleError || targetAdmin || data.id === context.userId) throw new Error("Este cadastro é de administrador e não pode ser alterado aqui.");
    const { data: target } = await supabaseAdmin.from("user_roles").select("user_id").eq("user_id", data.id).eq("role", "seller").maybeSingle();
    if (!target) throw new Error("Vendedor não encontrado.");
    const { data: account, error: lookupError } = await supabaseAdmin.auth.admin.getUserById(data.id);
    if (lookupError || !account?.user) throw new Error("Não foi possível localizar a conta de acesso do vendedor.");
    if (!data.active) {
      const { error: suspensionError } = await supabaseAdmin.auth.admin.updateUserById(data.id, {
        ban_duration: "876000h",
        ...(data.password ? { password: data.password, app_metadata: { seller_manual_password: true } } : {}),
      });
      if (suspensionError) throw new Error("Não foi possível suspender o acesso ou alterar a senha.");
    }
    const { error: r } = await supabaseAdmin.from("seller_permissions").upsert({ user_id: data.id, ...data.permissions });
    if (r) throw new Error("Não foi possível atualizar as permissões do vendedor.");
    const { error: p } = await supabaseAdmin.from("profiles").update({ name: data.name, phone: data.phone, active: data.active }).eq("id", data.id);
    if (p) throw new Error("Não foi possível atualizar o cadastro do vendedor.");
    if (data.active) {
      const { error: activationError } = await supabaseAdmin.auth.admin.updateUserById(data.id, {
        ban_duration: "none",
        // Manual accounts have a password even when their email was not confirmed at creation.
        ...(data.password ? { password: data.password, email_confirm: true, app_metadata: { seller_manual_password: true } } : account.user.app_metadata?.seller_manual_password === true ? { email_confirm: true } : {}),
      });
      if (activationError) {
        if (account.user.banned_until) await supabaseAdmin.from("profiles").update({ active: false }).eq("id", data.id);
        throw new Error("Não foi possível liberar o acesso ou alterar a senha.");
      }
    }
    await supabaseAdmin.from("access_activity").insert({ actor_id: context.userId, target_id: data.id, action: data.active ? "Cadastro e acesso ativo atualizados" : "Acesso suspenso" });
    return { ok: true };
  });


const publicSellerInfo = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30),
});

const signupInput = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(12).max(72).refine(value => new TextEncoder().encode(value).length <= 72, "A senha é longa demais."),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30),
  website: z.string().max(200).optional(),
});

export const requestSellerAccount = createServerFn({ method: "POST" })
  .inputValidator(d => signupInput.parse(d))
  .handler(async ({ data }) => {
    if (data.website) return { accepted: true };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: quota, error: quotaError } = await supabaseAdmin.rpc("consume_seller_signup_slot", { _email: data.email });
    if (quotaError || !quota) throw new Error("Não foi possível enviar o cadastro agora. Tente novamente mais tarde.");
    const { error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email, password: data.password, email_confirm: false,
      user_metadata: { name: data.name, phone: data.phone },
      app_metadata: { seller_request: true },
    });
    // Keep duplicate contacts indistinguishable from newly received requests.
    if (error && !["email_exists", "user_already_exists"].includes(error.code ?? ""))
      throw new Error("Não foi possível enviar o cadastro. Verifique se a senha atende aos requisitos e tente novamente.");
    return { accepted: true };
  });

export const getSellerRequests = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const requests: Array<{ id: string; email: string; name: string; phone: string }> = [];
    let truncated = false;
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 100 });
      if (error) throw new Error("Não foi possível carregar os pedidos de cadastro.");
      const candidates = data.users.flatMap(user => {
        const info = publicSellerInfo.safeParse(user.user_metadata);
        return user.email && user.app_metadata?.seller_request === true && info.success ? [{ id: user.id, email: user.email, name: info.data.name, phone: info.data.phone }] : [];
      });
      if (candidates.length) {
        const { data: roles, error: roleError } = await supabaseAdmin.from("user_roles").select("user_id").in("user_id", candidates.map(user => user.id));
        if (roleError) throw new Error("Não foi possível verificar os pedidos de cadastro.");
        const granted = new Set((roles ?? []).map(row => row.user_id));
        requests.push(...candidates.filter(user => !granted.has(user.id)));
      }
      if (data.users.length < 100 || !data.nextPage) break;
      if (page === 20) truncated = true;
    }
    return { requests, truncated };
  });

export const approveSellerRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid(), permissions, commissions: commissionsSchema }).parse(d))
  .handler(async ({ context, data }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { readCommissionSettings } = await import("./commissions.server");
    const commissionStorage = await readCommissionSettings(context.supabase, context.userId);
    if (commissionStorage.issue === "migration_required") throw new Error(COMMISSION_MIGRATION_REQUIRED);
    if (commissionStorage.issue === "unavailable") throw new Error(COMMISSION_UNAVAILABLE);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: account, error: accountError } = await supabaseAdmin.auth.admin.getUserById(data.id);
    const info = publicSellerInfo.safeParse(account?.user?.user_metadata);
    if (accountError || !account?.user?.email || account.user.app_metadata?.seller_request !== true || !info.success || data.id === context.userId)
      throw new Error("Pedido de cadastro não encontrado.");
    const { data: roles, error: roleError } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", data.id);
    if (roleError || !roles || roles.length) throw new Error("Este pedido já foi tratado ou pertence a uma conta existente.");
    const { error: p } = await supabaseAdmin.from("profiles").update({ email: account.user.email, name: info.data.name, phone: info.data.phone, active: true }).eq("id", data.id).select("id").single();
    if (p) throw new Error("Não foi possível liberar o cadastro. O acesso segue bloqueado.");
    const { error: permissionsError } = await supabaseAdmin.from("seller_permissions").upsert({ user_id: data.id, ...data.permissions });
    if (permissionsError) throw new Error("Não foi possível gravar as permissões. O acesso segue bloqueado.");
    const { error: commissionsError } = await context.supabase.from("seller_commissions").upsert({ user_id: data.id, hotel_kind: data.commissions.hotel.kind, hotel_value: data.commissions.hotel.value, air_kind: data.commissions.air.kind, air_value: data.commissions.air.value, bus_kind: data.commissions.bus.kind, bus_value: data.commissions.bus.value });
    if (commissionsError) throw new Error("Não foi possível gravar as comissões. O acesso segue bloqueado.");
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(data.id, { email_confirm: true });
    if (authError) throw new Error("Não foi possível validar o login. O acesso segue bloqueado.");
    // The role is the last write; unapproved or partially saved profiles cannot enter.
    const { error: grantError } = await supabaseAdmin.from("user_roles").insert({ user_id: data.id, role: "seller" });
    if (grantError) throw new Error("Não foi possível conceder o acesso. Confira a lista e tente novamente.");
    await supabaseAdmin.from("access_activity").insert({ actor_id: context.userId, target_id: data.id, action: "Pedido de cadastro de vendedor aprovado" });
    return { ok: true };
  });

export const activateSeller = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: targetAdmin, error: roleError } = await supabaseAdmin.from("user_roles").select("user_id").eq("user_id", data.id).eq("role", "admin").maybeSingle();
    if (roleError || targetAdmin || data.id === context.userId) throw new Error("Somente cadastros de vendedores podem ser ativados aqui.");
    const { data: target } = await supabaseAdmin.from("user_roles").select("user_id").eq("user_id", data.id).eq("role", "seller").maybeSingle();
    if (!target) throw new Error("Vendedor não encontrado.");
    const { data: account, error: lookupError } = await supabaseAdmin.auth.admin.getUserById(data.id);
    if (lookupError || !account?.user) throw new Error("Não foi possível localizar a conta de acesso do vendedor.");
    if (!account.user.email_confirmed_at && account.user.app_metadata?.seller_manual_password !== true) {
      throw new Error("O vendedor precisa aceitar o convite ou ter uma senha definida antes de ativar.");
    }
    const { data: profile, error: profileError } = await supabaseAdmin.from("profiles").select("active").eq("id", data.id).single();
    if (profileError || !profile) throw new Error("Cadastro de vendedor não encontrado.");
    const { error: enableError } = await supabaseAdmin.from("profiles").update({ active: true }).eq("id", data.id);
    if (enableError) throw new Error("Não foi possível ativar o cadastro do vendedor.");
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(data.id, {
      ban_duration: "none",
      ...(account.user.app_metadata?.seller_manual_password === true ? { email_confirm: true } : {}),
    });
    if (authError) {
      if (!profile.active) await supabaseAdmin.from("profiles").update({ active: false }).eq("id", data.id);
      throw new Error("Não foi possível liberar a entrada do vendedor. Tente novamente.");
    }
    await supabaseAdmin.from("access_activity").insert({ actor_id: context.userId, target_id: data.id, action: "Acesso de vendedor ativado" });
    return { ok: true };
  });

export const deleteSeller = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { data: targetAdmin } = await context.supabase.rpc("has_role", { _user_id: data.id, _role: "admin" });
    if (targetAdmin || data.id === context.userId) throw new Error("Administradores não podem ser excluídos aqui.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target } = await supabaseAdmin.from("user_roles").select("user_id").eq("user_id", data.id).eq("role", "seller").maybeSingle();
    if (!target) throw new Error("Vendedor não encontrado.");
    await supabaseAdmin.from("seller_permissions").delete().eq("user_id", data.id);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.id);
    if (error) throw new Error("Não foi possível excluir o vendedor.");
    await supabaseAdmin.from("access_activity").insert({ actor_id: context.userId, action: "Vendedor excluído" });
    return { ok: true };
  });

export const saveSettings = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({
    agency_name: z.string().trim().min(2).max(100),
    whatsapp: z.string().regex(/^\d{10,15}$/),
    logo_url: z.string().url().nullable().optional(),
  }).parse(d))
  .handler(async ({ context, data }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("system_settings").upsert({ id: 1, ...data });
    if (error) throw new Error("Não foi possível salvar as configurações.");
    await supabaseAdmin.from("access_activity").insert({ actor_id: context.userId, action: "Dados da agência atualizados" });
    return { ok: true };
  });

export const savePaymentRules = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(data => paymentRulesSchema.parse(data))
  .handler(async ({ context, data }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { normalizePaymentRules } = await import("./payment-rules");
    const normalized = normalizePaymentRules(data);
    const { error } = await supabaseAdmin.from("system_settings").upsert({ id: 1, payment_rules: normalized });
    if (error) throw new Error("Não foi possível salvar as formas de pagamento. Verifique se a migração 0010 foi aplicada.");
    await supabaseAdmin.from("access_activity").insert({ actor_id: context.userId, action: "Regras de pagamento atualizadas" });
    return { ok: true };
  });

export const getPaymentRules = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("./access.server");
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase.from("system_settings").select("*").eq("id", 1).maybeSingle();
    if (error) return DEFAULT_PAYMENT_RULES;
    const { normalizePaymentRules } = await import("./payment-rules");
    return normalizePaymentRules(data?.payment_rules ?? DEFAULT_PAYMENT_RULES);
  });

/** Pricing preview for users allowed to create proposals. The secret supplier
 * costs stay elsewhere; these are only the commercial payment conditions. */
export const getProposalPaymentRules = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertPermission } = await import("./access.server");
    await assertPermission(context.supabase, "create_proposals");
    const { data, error } = await context.supabase.from("system_settings").select("*").eq("id", 1).maybeSingle();
    const { normalizePaymentRules } = await import("./payment-rules");
    return normalizePaymentRules(error ? DEFAULT_PAYMENT_RULES : data?.payment_rules ?? DEFAULT_PAYMENT_RULES);
  });

export const listMyProposals = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { maintainProposalLifecycle } = await import("./proposal-lifecycle.server");
  await maintainProposalLifecycle();
  const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  const { data: seller } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "seller" });
  if (!admin && !seller) throw new Error("Acesso suspenso ou não autorizado.");
  let query = context.supabase.from("proposals").select("code,payload,created_at,owner_id,status,sent_at,updated_at").order("created_at", { ascending: false });
  if (!admin) query = query.eq("owner_id", context.userId);
  const { data, error } = await query;
  if (error) throw new Error("Não foi possível carregar suas propostas.");
  const { data: people, error: peopleError } = await context.supabase.from("profiles").select("id,name,email");
  if (peopleError) throw new Error("Não foi possível carregar a equipe.");
  const { readCommissionOverview } = await import("./commissions.server");
  const commissions = await readCommissionOverview(context.supabase);
  const { data: acceptanceData, error: acceptanceError } = await context.supabase.rpc("my_proposal_acceptances");
  if (acceptanceError) throw new Error("Não foi possível carregar os pacotes aprovados.");
  const acceptances = z.array(acceptanceSchema).parse(acceptanceData ?? []);
  return (data ?? []).map(row => {
    const rule = commissions.records.find(item => item.userId === row.owner_id)?.settings;
    return { ...row, acceptance: acceptances.find(item => item.code === row.code) ?? null, commissions: !commissions.issue && rule?.configured ? rule : null, seller_name: people?.find(person => person.id === row.owner_id)?.name || people?.find(person => person.id === row.owner_id)?.email || "Cadastro anterior" };
  });
});
