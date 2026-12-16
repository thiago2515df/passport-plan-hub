export const bunnyNative = import.meta.env.VITE_PROPOSAL_BUNNY_NATIVE === "1";

export type BunnyIdentity = { id: string; name: string; role: "admin" | "seller" };
const identityChanged = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("bunny-identity-changed"));
};

export async function bunnyIdentity(): Promise<BunnyIdentity | null> {
  try {
    const response = await fetch("/api/equipe/eu", { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) return null;
    const value = await response.json();
    return (typeof value.id === "string" && typeof value.name === "string" &&
      (value.role === "admin" || value.role === "seller")) ? value : null;
  } catch { return null; }
}

async function changeSession(path: string, body: Record<string, string>) {
  const response = await fetch(path, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(response.status === 429 ? "Muitas tentativas. Tente novamente em instantes." : "Não foi possível entrar. Confira suas credenciais.");
  identityChanged();
}

export async function bunnySignIn(email: string, password: string) {
  await changeSession("/api/auth/sign-in/email", { email, password });
  const identity = await bunnyIdentity();
  if (!identity) throw new Error("Sua conta não tem acesso ativo.");
  return identity;
}
export const bunnySignOut = () => changeSession("/api/auth/sign-out", {});
