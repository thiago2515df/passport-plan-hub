type ErrorInfo = { statusCode?: unknown; status?: unknown; cause?: unknown; lastError?: unknown; errors?: unknown; message?: unknown; responseBody?: unknown; responseHeaders?: Record<string, string> };
type Failure = { status?: number; retryMs?: number; unavailable: boolean; rateLimited: boolean; reason: "quota" | "vision" | "timeout" | "model" | "upstream" | "request" };
export function imageModelCandidates(primary: string, fallback = "gemini-3.5-flash", visionChain = ""): string[] {
  const chain = visionChain.trim();
  const candidates = [...new Set([primary, ...fallback.split(",")].map(v => v.trim()).filter(Boolean))];
  // A named, seller-curated chain is optional. Do not use unrestricted auto.
  if (/^auto:[a-zA-Z0-9_-]{1,20}$/.test(chain) && !/^auto:(?:auto|smart|fast|cheap|budget|intelligence|speed|active|default|reliable|balanced|fastest|smartest)$/i.test(chain)) {
    return [...new Set([...candidates.slice(0, 2), chain])];
  }
  return candidates.slice(0, 3);
}
export function classifyFlightAiError(error: unknown, now = Date.now()): Failure {
  const queue: unknown[] = [error];
  const seen = new Set<unknown>();
  let status: number | undefined;
  let retryMs: number | undefined;
  let text = "";
  while (queue.length && seen.size < 16) {
    const value = queue.shift();
    if (!value || typeof value !== "object" || seen.has(value)) continue;
    seen.add(value);
    const e = value as ErrorInfo;
    const code = e.statusCode ?? e.status;
    if (typeof code === "number") status = code;
    for (const detail of [e.message, e.responseBody]) if (typeof detail === "string") text += " " + detail.slice(0, 4000);
    const header = Object.entries(e.responseHeaders ?? {}).find(([k]) => k.toLowerCase() === "retry-after")?.[1];
    if (header) {
      const seconds = Number(header);
      const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - now;
      if (ms > 0) retryMs = Math.max(retryMs ?? 0, ms);
    }
    queue.push(e.cause, e.lastError);
    if (Array.isArray(e.errors)) queue.push(...e.errors.slice(-3));
  }
  const reset = text.match(/soonest reset\s*[~≈]?\s*(\d+)\s*(s(?:ec(?:onds?)?)?|m(?:in(?:utes?)?)?)\b/i);
  if (reset) retryMs = Math.max(retryMs ?? 0, Number(reset[1]) * (reset[2]?.toLowerCase().startsWith("m") ? 60000 : 1000));
  const timestamp = text.match(/"retryAtMs"\s*:\s*(\d+)/);
  if (timestamp) retryMs = Math.max(retryMs ?? 0, Number(timestamp[1]) - now);
  // Auth and request errors must never be masked by a model switch.
  const rateLimited = status === 429 || (status == null && /rate.limit|cooldown|all vision.capable models/i.test(text));
  const unavailable = rateLimited || status === 404 || (status != null && status >= 500 && status <= 599) ||
    (status === 422 && /no_vision_model|vision|model.*unavailable/i.test(text)) ||
    (status === 400 && /model_not_found|model_not_supported|no_vision_model/i.test(text)) ||
    (status == null && /timeout|timed out|aborterror|fetch failed|ECONNRESET|ETIMEDOUT|network error/i.test(text));
  const reason = rateLimited ? "quota" : /no_vision_model|no vision.capable model|no.*usable API key/i.test(text) ? "vision" : /timeout|timed out|aborterror|abort|ETIMEDOUT/i.test(text) ? "timeout" : status === 404 || /model_not_found|model_not_supported/i.test(text) ? "model" : unavailable ? "upstream" : "request";
  return { status, retryMs, rateLimited, unavailable, reason };
}
const cooldowns = new Map<string, { until: number; rateLimited: boolean; reason: Failure["reason"] }>();
export async function withFlightAiFallback<T>(models: string[], invoke: (model: string) => Promise<T>, scope: string, now: () => number = Date.now): Promise<T> {
  let earliest = Infinity;
  let limited = false;
  const reasons = new Set<Failure["reason"]>();
  for (const model of models) {
    const key = scope + "|" + model;
    const time = now();
    const cached = cooldowns.get(key);
    if (cached && cached.until > time) { earliest = Math.min(earliest, cached.until); limited ||= cached.rateLimited; reasons.add(cached.reason); continue; }
    cooldowns.delete(key);
    try { return await invoke(model); }
    catch (error) {
      const info = classifyFlightAiError(error, now());
      // Never log images, prompts, credentials, raw provider responses or headers.
      console.warn("[flight-ai]", JSON.stringify({ model, status: info.status ?? null, reason: info.reason, retryMs: info.retryMs ?? null }));
      if (!info.unavailable) {
        if (info.status === 401) throw new Error("A chave unificada do FreeLLMAPI não foi aceita. Confira FREELLMAPI_API_KEY.");
        if (info.status === 403) throw new Error("O FreeLLMAPI recusou o acesso. Confira as permissões da chave.");
        if (info.status === 400 || info.status === 422) throw new Error("A IA não conseguiu processar esta imagem. Confira o formato da captura.");
        throw new Error("A IA não conseguiu concluir a leitura. Confira a imagem e tente novamente.");
      }
      limited ||= info.rateLimited;
      reasons.add(info.reason);
      const delay = Math.min(3600000, Math.max(1000, info.retryMs ?? (info.rateLimited ? 60000 : 15000)));
      const next = now() + delay;
      cooldowns.set(key, { until: next, rateLimited: info.rateLimited, reason: info.reason });
      earliest = Math.min(earliest, next);
    }
  }
  const seconds = Number.isFinite(earliest) ? Math.max(1, Math.ceil((earliest - now()) / 1000)) : 60;
  const message = limited ? "A IA atingiu o limite temporário de consultas." : reasons.size === 1 && reasons.has("vision") ? "Nenhum modelo de visão com chave utilizável. Confira os provedores no FreeLLMAPI." : reasons.size === 1 && reasons.has("timeout") ? "Os provedores de IA excederam o tempo de resposta." : "Os modelos de IA estão temporariamente indisponíveis.";
  throw new Error(message + " Tente novamente em " + seconds + " s. Nenhum voo foi alterado.");
}
