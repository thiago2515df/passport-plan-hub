export type RateHawkProperty = { hid: number; name: string; address?: string; photos?: string[] };
export type RateHawkQuote = {
  id: string; hid: number; name: string; address: string; room: string;
  photos: string[]; amount: number; currency: string; meals: string;
  cancellationKnown: boolean; freeCancellationBefore?: string;
  taxes: { amount: string; currency: string; included: boolean | null }[];
};
export const rateHawkSample: RateHawkProperty = { hid: 10004834, name: "Conrad Los Angeles (hotel de teste)" };
const record = (x: unknown): Record<string, unknown> => x && typeof x === "object" ? x as Record<string, unknown> : {};
const array = (x: unknown): unknown[] => Array.isArray(x) ? x : [];
const str = (x: unknown) => typeof x === "string" ? x : "";
const currency = (x: unknown) => typeof x === "string" && /^[A-Z]{3}$/.test(x) ? x : "";
export const cityKey = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function rateHawkPhotos(input: unknown): string[] {
  return [...new Set(array(input).flatMap(raw => {
    if (typeof raw !== "string") return [];
    try {
      const url = new URL(raw.replaceAll("{size}", "640x400"));
      if (url.protocol !== "https:" || !["cdn.ratehawk.net", "cdn.worldota.net"].includes(url.host)
        || url.username || url.password || url.search || url.hash
        || !/^\/t\/[a-z0-9]+\/(?:content|extranet)\/[a-z0-9/_-]+\.(jpeg|jpg|png|webp)$/i.test(url.pathname)) return [];
      return [url.href];
    } catch { return []; }
  }))].slice(0, 12);
}

export function mapRateHawkQuotes(input: unknown, properties: RateHawkProperty[], requestedCurrency: string): RateHawkQuote[] {
  const known = new Map(properties.map(p => [p["hid"], p]));
  const quotes: RateHawkQuote[] = [];
  for (const item of array(record(record(input)["data"])["hotels"])) {
    const hotel = record(item);
    const prop = typeof hotel["hid"] === "number" ? known.get(hotel["hid"]) : undefined;
    if (!prop) continue;
    for (const [i, raw] of array(hotel["rates"]).entries()) {
      const rate = record(raw);
      const options = array(record(rate["payment_options"])["payment_types"]).map(record);
      const payment = options.find(p => currency(p["show_currency_code"]) === requestedCurrency && /^\d+(\.\d{1,2})?$/.test(str(p["show_amount"])) && Number(p["show_amount"]) > 0);
      if (!payment) continue;
      const policy = record(payment["cancellation_penalties"]);
      const free = str(policy["free_cancellation_before"]);
      const rawTaxes = array(record(payment["tax_data"])["taxes"]);
      quotes.push({
        id: `${prop["hid"]}-${i}`, hid: prop["hid"], name: prop.name, address: prop.address ?? "",
        room: str(rate["room_name"]) || str(record(rate["room_data_trans"])["main_room_type"]),
        photos: rateHawkPhotos(prop.photos), amount: Number(payment["show_amount"]), currency: requestedCurrency,
        meals: str(record(rate["meal_data"])["value"]) || str(rate["meal"]),
        cancellationKnown: Boolean(free),
        ...(free ? { freeCancellationBefore: free } : {}),
        taxes: rawTaxes.map(record).map(t => ({
          amount: str(t["amount"]), currency: currency(t["currency_code"]),
          included: typeof t["included_by_supplier"] === "boolean" ? t["included_by_supplier"] : null,
        })),
      });
    }
  }
  return quotes.sort((a, b) => a["amount"] - b["amount"]).slice(0, 100);
}

