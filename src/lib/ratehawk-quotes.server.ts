import { execFile } from "node:child_process";
import { cityKey, mapRateHawkQuotes, rateHawkSample, rateHawkPhotos, type RateHawkProperty } from "./ratehawk-quotes";

type Input = { destination: string; checkin: string; checkout: string; rooms: { adults: number; childAges: number[] }[] };
const hosts = { sandbox: "https://api-sandbox.ratehawk.com", live: "https://api.ratehawk.com" } as const;
function fetchQuote(host: string, id: string, key: string, payload: object) {
  return new Promise<{ code: number; json: unknown }>((resolve, reject) => {
    const child = execFile("curl", [
      "-q", "--config", "-", "--silent", "--show-error", "--basic",
      "--proto", "=https", "--max-time", "25", "--header", "Content-Type: application/json",
      "--data", JSON.stringify(payload), "--write-out", "\n%{http_code}",
      host + "/api/b2b/v3/search/serp/hotels/",
    ], { timeout: 28_000, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
      if (error) return reject(new Error("Não foi possível conectar à RateHawk."));
      const at = stdout.lastIndexOf("\n");
      const code = Number(stdout.slice(at + 1));
      try { resolve({ code, json: JSON.parse(stdout.slice(0, at)) }); }
      catch { resolve({ code, json: undefined }); }
    });
    child.stdin?.on("error", () => {}); // execFile callback reports a process failure
    child.stdin?.end("user = " + JSON.stringify(id + ":" + key) + "\n");
  });
}

function catalogFor(destination: string): RateHawkProperty[] {
  let raw: unknown;
  try { raw = JSON.parse(process.env["RATEHAWK_LIVE_CATALOG"] ?? "{}"); }
  catch { throw new Error("Catálogo RateHawk não configurado pelo administrador."); }
  const groups = raw && typeof raw === "object" ? Object.entries(raw) : [];
  const group = groups.filter(([city]) => cityKey(city) === cityKey(destination));
  if (group.length !== 1 || !Array.isArray(group[0]?.[1])) return [];
  const list = (group[0][1] as unknown[]).flatMap(p => {
    if (!p || typeof p !== "object" || !("hid" in p) || !("name" in p)) return [];
    if (typeof p.hid !== "number" || !Number.isSafeInteger(p.hid) || p.hid < 1 || typeof p.name !== "string" || !p.name.trim()) return [];
    const address = "address" in p && typeof p.address === "string" ? p.address.slice(0, 300) : "";
    return [{ hid: p.hid, name: p.name.trim().slice(0, 120), address, photos: rateHawkPhotos("photos" in p ? p.photos : undefined) }];
  });
  return [...new Map(list.map(p => [p.hid, p])).values()].slice(0, 100);
}

export function rateHawkLiveEnabled() { return process.env["RATEHAWK_MODE"] === "live"; }

export async function rateHawkSearch(input: Input) {
  const mode = process.env["RATEHAWK_MODE"] || "sandbox";
  if (mode !== "sandbox" && mode !== "live") throw new Error("Modo RateHawk inválido.");
  const sandbox = mode === "sandbox";
  const id = (sandbox ? process.env["RATEHAWK_SANDBOX_KEY_ID"] : process.env["RATEHAWK_LIVE_KEY_ID"])?.trim();
  const key = (sandbox ? process.env["RATEHAWK_SANDBOX_API_KEY"] : process.env["RATEHAWK_LIVE_API_KEY"])?.trim();
  if (!id || !/^\d+$/.test(id) || !key || /[\r\n\x00]/.test(key)) throw new Error("RateHawk ainda não configurada no servidor.");
  let samplePhotos: string[] = [];
  if (sandbox) {
    try { samplePhotos = rateHawkPhotos(JSON.parse(process.env["RATEHAWK_SANDBOX_PHOTOS"] || "[]")); } catch { /* photos remain optional */ }
  }
  const properties = sandbox ? [{ ...rateHawkSample, photos: samplePhotos }] : catalogFor(input.destination);
  if (!properties.length) throw new Error("Ainda não há hotéis RateHawk verificados para este destino.");
  const currency = sandbox ? "USD" : "BRL";
  const { code, json } = await fetchQuote(hosts[mode], id, key, {
    checkin: input.checkin, checkout: input.checkout, residency: sandbox ? "gb" : "br",
    language: sandbox ? "en" : "pt", currency,
    guests: input.rooms.map(room => ({ adults: room.adults, children: room.childAges })),
    hids: properties.map(p => p.hid), timeout: 20,
  });
  if (code !== 200 || !json || typeof json !== "object" || !("status" in json) || json.status !== "ok") {
    throw new Error(code === 403 ? "A RateHawk recusou a consulta (HTTP 403)." : "A RateHawk não retornou uma consulta válida.");
  }
  return { sandbox, quotes: mapRateHawkQuotes(json, properties, currency) };
}

