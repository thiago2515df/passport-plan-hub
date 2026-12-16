import { afterEach, describe, expect, it, vi } from "vitest";
import { bunnyIdentity, bunnySignIn } from "@/lib/bunny-native-access";

afterEach(() => { vi.unstubAllGlobals(); });

describe("login original com o backend novo", () => {
  it("consulta a sessão e usa o cookie da origem, não um token do Supabase", async () => {
    const fake = vi.fn()
      .mockResolvedValueOnce(new Response("{}", { status: 200 }))
      .mockResolvedValueOnce(Response.json({ id: "seller-a", name: "Equipe", role: "seller" }));
    vi.stubGlobal("fetch", fake);
    await expect(bunnySignIn("equipe@example.invalid", "not-a-real-password")).resolves.toEqual({ id: "seller-a", name: "Equipe", role: "seller" });
    expect(fake.mock.calls[0][0]).toBe("/api/auth/sign-in/email");
    expect(fake.mock.calls[0][1]).toMatchObject({ credentials: "same-origin", method: "POST" });
    expect(fake.mock.calls[1][0]).toBe("/api/equipe/eu");
  });
  it("recusa identidade sem perfil de equipe", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ id: "guest", name: "Outro", role: "guest" })));
    await expect(bunnyIdentity()).resolves.toBeNull();
  });
});
