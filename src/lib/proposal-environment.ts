const LIVE_ORIGINS = new Set([
  "https://propostabsb.excursaobrasilia.com.br",
  "https://passport-plan-hub.lovable.app",
  "https://id-preview--ddd66a00-5f11-4b98-aeb8-15d4f4b34f1b.lovable.app",
]);
const LIVE_BACKEND_REF = "qsezhcorqurhtxfhcqxq";

export const proposalStaging = import.meta.env.VITE_PROPOSAL_STAGING === "1";

export function requireStagingOrigin(raw?: string): string {
  const url = new URL(raw ?? "");
  if (url.pathname !== "/" || url.username || url.password || url.search || url.hash ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) ||
      LIVE_ORIGINS.has(url.origin) || url.hostname.endsWith(".excursaobrasilia.com.br")) {
    throw new Error("O piloto exige uma origem própria, fora de produção.");
  }
  return url.origin;
}

export function rejectLiveStagingBackend(raw?: string) {
  if (!raw) return;
  const url = new URL(raw);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      url.hostname.includes(LIVE_BACKEND_REF) || url.hostname.endsWith(".excursaobrasilia.com.br")) {
    throw new Error("Backend de produção não permitido na cópia de teste.");
  }
}

export function proposalPublicOrigin() {
  if (import.meta.env.VITE_PROPOSAL_BUNNY_NATIVE === "1") {
    const nativeOrigin = typeof window !== "undefined" ? window.location.origin :
      typeof process !== "undefined" ? process.env["PROPOSTAS_UI_ORIGIN"] : undefined;
    const isolated = nativeOrigin ?? import.meta.env.VITE_PROPOSAL_STAGING_ORIGIN;
    return isolated ? requireStagingOrigin(isolated) : "";
  }
  return proposalStaging
    ? requireStagingOrigin(import.meta.env.VITE_PROPOSAL_STAGING_ORIGIN)
    : "https://propostabsb.excursaobrasilia.com.br";
}
