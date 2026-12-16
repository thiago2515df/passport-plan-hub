import { describe, expect, it, vi, afterEach } from "vitest";
import { requireStagingOrigin, rejectLiveStagingBackend } from "@/lib/proposal-environment";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("isolamento de propostas", () => {
  it("recusa a origem atual e URLs com caminho ou credenciais", () => {
    expect(() => requireStagingOrigin("https://propostabsb.excursaobrasilia.com.br")).toThrow();
    expect(() => requireStagingOrigin("https://viagem.excursaobrasilia.com.br")).toThrow();
    expect(() => requireStagingOrigin("https://teste.example.org/p/123")).toThrow();
    expect(() => requireStagingOrigin("https://a:b@teste.example.org")).toThrow();
    expect(requireStagingOrigin("http://127.0.0.1:3818")).toBe("http://127.0.0.1:3818");
  });
  it("bloqueia o backend atual", () => {
    expect(() => rejectLiveStagingBackend("https://qsezhcorqurhtxfhcqxq.supabase.co")).toThrow();
    expect(() => rejectLiveStagingBackend("https://novo.example.org")).not.toThrow();
  });
  it("gera só um link de teste e não inclui nome de cliente no texto", async () => {
    vi.stubEnv("VITE_PROPOSAL_STAGING", "1");
    vi.stubEnv("VITE_PROPOSAL_STAGING_ORIGIN", "http://127.0.0.1:3818");
    vi.resetModules();
    const { proposalShareMessage } = await import("@/lib/proposal-message");
    const msg = proposalShareMessage({ cliente: "Cliente", destino: "Rio", checkin: "2027-01-01", checkout: "2027-01-03", hospedes: "2", rav: 0 }, "abc123");
    expect(msg).toContain("http://127.0.0.1:3818/p/abc123");
    expect(msg).not.toContain("Cliente");
    expect(msg).not.toContain("excursaobrasilia");
  });
});
