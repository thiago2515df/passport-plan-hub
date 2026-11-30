import { describe, expect, it, vi } from "vitest";
import { classifyFlightAiError, imageModelCandidates, withFlightAiFallback } from "./flight-ai-fallback";
describe("flight image model fallback", () => {
  it("unwraps SDK retry errors and provider cooldown", () => {
    const error = { message: "Failed after 3 attempts", lastError: { statusCode: 429, message: "All vision-capable models are rate-limited. Soonest reset ~73s." } };
    expect(classifyFlightAiError(error)).toMatchObject({ status:429, rateLimited:true, retryMs:73000, unavailable:true });
  });
  it("uses the reserve model once and skips a cooling primary on the next upload", async () => {
    let time = 1000;
    const invoke = vi.fn(async (model: string) => { if (model === "primary") throw {statusCode:429,responseHeaders:{"retry-after":"73"}}; return model; });
    const models = ["primary","reserve"];
    expect(await withFlightAiFallback(models,invoke,"test-fallback",()=>time)).toBe("reserve");
    expect(await withFlightAiFallback(models,invoke,"test-fallback",()=>time)).toBe("reserve");
    expect(invoke.mock.calls.map(c=>c[0])).toEqual(["primary","reserve","reserve"]);
    time += 74000;
    await withFlightAiFallback(models,invoke,"test-fallback",()=>time);
    expect(invoke.mock.calls.map(c=>c[0])).toEqual(["primary","reserve","reserve","primary","reserve"]);
  });
  it("does not retry authentication failures or expose raw provider errors", async () => {
    const invoke = vi.fn(async () => { throw {statusCode:401,message:"private secret"}; });
    await expect(withFlightAiFallback(["primary","reserve"],invoke,"auth")).rejects.toThrow("chave unificada");
    expect(invoke).toHaveBeenCalledTimes(1);
  });
  it("reports a bounded wait when all models are limited, without repeating calls", async () => {
    const invoke = vi.fn(async () => { throw {statusCode:429,message:"Soonest reset ~73s"}; });
    const models = ["primary","reserve"];
    await expect(withFlightAiFallback(models,invoke,"all-limited",()=>1000)).rejects.toThrow("73 s");
    await expect(withFlightAiFallback(models,invoke,"all-limited",()=>2000)).rejects.toThrow("72 s");
    expect(invoke).toHaveBeenCalledTimes(2);
  });
  it("deduplicates models and supports an explicitly disabled fallback", () => {
    expect(imageModelCandidates("gemini-3.6-flash","gemini-3.6-flash,gemini-3.5-flash")).toEqual(["gemini-3.6-flash","gemini-3.5-flash"]);
    expect(imageModelCandidates("primary","")).toEqual(["primary"]);
  });
});
