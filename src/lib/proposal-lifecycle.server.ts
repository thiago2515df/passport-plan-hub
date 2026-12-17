import { supabaseAdmin } from "@/integrations/supabase/client.server";

const PROPOSAL_TTL_MS = 24 * 60 * 60 * 1000;

export type ProposalLifecycleState = "active" | "approved" | "expired" | "cancelled" | "archived" | "missing";

export async function maintainProposalLifecycle(code?: string) {
  const { error } = await supabaseAdmin.rpc("maintain_proposal_retention", code ? { _code: code } : {});
  if (error) throw new Error("Não foi possível atualizar o ciclo de vida das propostas.");
}

export async function getProposalLifecycleState(code: string) {
  await maintainProposalLifecycle(code);

  const { data, error } = await supabaseAdmin
    .from("proposals")
    .select("status,created_at")
    .eq("code", code)
    .maybeSingle();

  if (error) throw new Error("Não foi possível validar a proposta.");
  if (!data) return { state: "missing" as ProposalLifecycleState, expiresAt: null };
  if (data.status === "approved" || data.status === "archived" || data.status === "cancelled") {
    return { state: data.status as ProposalLifecycleState, expiresAt: null };
  }
  const deadline = new Date(data.created_at).getTime() + PROPOSAL_TTL_MS;
  return {
    state: (deadline <= Date.now() ? "expired" : "active") as ProposalLifecycleState,
    expiresAt: new Date(deadline).toISOString(),
  };
}
