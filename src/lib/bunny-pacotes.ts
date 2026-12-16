import { decodeProposal } from "./hotels";
type Row = { id: string; ownerId: string; payload: { encoded?: string }; updated_at: number };

async function drafts(path = "", method = "GET", body?: unknown) {
  const response = await fetch("/api/propostas" + path, {
    method, credentials: "same-origin", cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (response.status === 409) throw new Error("Alguém atualizou esse rascunho. Reabra antes de salvar.");
  if (!response.ok) throw new Error("Não foi possível abrir ou salvar o rascunho na Bunny.");
  return response.json();
}

export async function loadNativePackage(code: string) {
  const row: Row = await drafts("/" + encodeURIComponent(code));
  const payload = row.payload?.encoded;
  if (!payload || !decodeProposal(payload)) throw new Error("Esse rascunho não foi criado no editor original.");
  return { code: row.id, payload, ownerId: row.ownerId, revisionTime: row.updated_at };
}

export async function saveNativePackage(input: { code?: string; revisionTime?: number; payload: string }) {
  const proposal = decodeProposal(input.payload);
  if (!proposal) throw new Error("Proposta inválida.");
  const title = proposal.s.destino.trim().slice(0, 160);
  if (!title) throw new Error("Informe o destino da proposta.");
  if (input.code && typeof input.revisionTime !== "number") throw new Error("Reabra o rascunho antes de salvar.");
  const row: { id: string; updated_at: number } = await drafts(
    input.code ? "/" + encodeURIComponent(input.code) : "",
    input.code ? "PATCH" : "POST",
    { title, payload: { encoded: input.payload }, ...(input.code ? { updated_at: input.revisionTime } : {}) },
  );
  return { code: row.id, revisionTime: row.updated_at };
}

import type { SellerCommissions } from "./package-pricing";
import type { SellerCommissionSettings } from "./commission-rules";
export async function readNativeCommissions(userId?: string): Promise<SellerCommissionSettings> {
  const result = await fetch("/api/comissoes" + (userId ? "/" + encodeURIComponent(userId) : ""), {
    cache: "no-store", credentials: "same-origin",
  });
  if (!result.ok) throw new Error("Não foi possível verificar as comissões na Bunny.");
  return result.json();
}
export async function saveNativeCommissions(userId: string, rules: SellerCommissions) {
  const result = await fetch("/api/comissoes/" + encodeURIComponent(userId), {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rules),
  });
  if (!result.ok) throw new Error("Não foi possível salvar as comissões na Bunny.");
}

export async function publishNativePackage(code: string, updated_at: number, commissionUpdatedAt: string) {
  const response = await fetch("/api/propostas/" + encodeURIComponent(code) + "/publicar", {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ updated_at, commissionUpdatedAt }),
  });
  if (!response.ok) {
    const value = await response.json().catch(() => null);
    throw new Error(typeof value?.erro === "string" ? value.erro : "Não foi possível gerar o link.");
  }
  const result = await response.json();
  if (typeof result.path !== "string" || !/^\/p\/[a-f0-9]{48}$/.test(result.path)) throw new Error("Link de proposta inválido.");
  return result as { path: string; expiresAt: string };
}
