import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeProposal, decodeProposal } from "@/lib/hotels";
import { loadNativePackage, saveNativePackage } from "@/lib/bunny-pacotes";
afterEach(() => vi.unstubAllGlobals());
const draft = { s: { destino: "Pirenópolis", checkin: "2027-01-01", checkout: "2027-01-03", hospedes: "2", rav: 0 },
  hotels: [{ name: "Demonstração", address: "Fictício", stars: 3, nightly: 250, total: 500, image: "" }] };
describe("rascunho Bunny no formato original", () => {
  it("não modifica o conteúdo original, guarda a revisão e preserva dono", async () => {
    const payload = encodeProposal(draft);
    const fake = vi.fn()
      .mockResolvedValueOnce(Response.json({ id: "abc", updated_at: 100 }))
      .mockResolvedValueOnce(Response.json({ id: "abc", ownerId: "seller", updated_at: 100, payload: { encoded: payload } }))
      .mockResolvedValueOnce(Response.json({ id: "abc", updated_at: 101 }));
    vi.stubGlobal("fetch", fake);
    const saved = await saveNativePackage({ payload });
    const row = await loadNativePackage(saved.code);
    expect(decodeProposal(row.payload)).toEqual(draft);
    expect(row.ownerId).toBe("seller");
    await saveNativePackage({ code: row.code, revisionTime: row.revisionTime, payload });
    expect(fake.mock.calls[0][0]).toBe("/api/propostas");
    expect(JSON.parse(fake.mock.calls[2][1].body).updated_at).toBe(100);
  });
  it("não edita às cegas e não ignora conflito de versão", async () => {
    const payload = encodeProposal(draft);
    const fake = vi.fn().mockResolvedValueOnce(new Response(null, { status: 409 }));
    vi.stubGlobal("fetch", fake);
    await expect(saveNativePackage({ code: "abc", payload })).rejects.toThrow("Reabra");
    await expect(saveNativePackage({ code: "abc", revisionTime: 1, payload })).rejects.toThrow("atualizou");
    expect(fake).toHaveBeenCalledTimes(1);
  });
});
