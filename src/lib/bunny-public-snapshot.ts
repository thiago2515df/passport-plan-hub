import { customerProposal } from "@/lib/customer-proposal";
import { decodeProposal, encodeProposal } from "@/lib/hotels";
import type { SellerCommissions } from "@/lib/package-pricing";
import { customerPackageTotal, normalizePaymentRules, rateForInterestFreeInstallments } from "@/lib/payment-rules";
import { normalizeExtraServices } from "@/lib/extra-services";

const MAX_CENTS = 100_000_000_000;
const validAmount = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= MAX_CENTS / 100;
const url = (value: string | undefined): string => {
  if (!value) return "";
  try { const parsed = new URL(value); return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.href : ""; }
  catch { return ""; }
};
const realDate = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const date = new Date(iso + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso;
};

export function makePublicSnapshot(encoded: string, commissions: SellerCommissions, configuredPaymentRules: unknown) {
  const p = decodeProposal(encoded);
  if (!p || !p.s.destino?.trim() || !realDate(p.s.checkin) || !realDate(p.s.checkout) ||
      p.s.checkout <= p.s.checkin || !p.hotels.length || p.hotels.length > 60 ||
      p.hotels.some(h => typeof h.name !== "string" || !h.name.trim() || !validAmount(h.total)) ||
      !validAmount(p.s.transport?.price ?? 0)) throw new Error("Dados incompletos para compartilhar.");
  for (const rule of Object.values(commissions)) {
    if (!validAmount(rule.value) || !["fixed","percent"].includes(rule.kind) || (rule.kind === "percent" && rule.value > 100)) throw new Error("Comissões inválidas.");
  }
  const layers = [p.s.extras, ...p.hotels.map(h => h.extras)];
  if (layers.flatMap(items => items ?? []).some(item => !validAmount(item.cost))) throw new Error("Adicionais inválidos.");
  const input = { ...p,
    s: { ...p.s, extras: normalizeExtraServices(p.s.extras, "proposta") },
    hotels: p.hotels.map(h => ({ ...h, extras: normalizeExtraServices(h.extras, h.name) })),
  };
  const pub = customerProposal(input, commissions);
  const rules = normalizePaymentRules(configuredPaymentRules);
  const installments = p.s.interestFreeInstallments ?? 6;
  if (!Number.isInteger(installments) || installments < 0 || installments > 12) throw new Error("Parcelamento inválido.");
  const fee = rateForInterestFreeInstallments(rules, installments);
  pub.s.paymentRules = { ...rules, card:{...rules.card, embeddedFeePercent:fee}, pix:{...rules.pix, discountPercent:fee} };
  pub.s.interestFreeInstallments = installments;
  if (pub.s.transport) {
    delete pub.s.transport.outbound.ticket;
    delete pub.s.transport.inbound.ticket;
  }
  for (const stay of pub.s.multiHotelStays ?? []) {
    if (!stay.hotel) continue;
    stay.hotel.image = url(stay.hotel.image);
    stay.hotel.images = stay.hotel.images?.map(url).filter(Boolean);
    delete stay.hotel.publicDetails;
  }
  for (const hotel of pub.hotels) {
    hotel.image = url(hotel.image);
    hotel.images = hotel.images?.map(url).filter(Boolean);
    delete hotel.publicDetails;
    delete hotel.sourceUrl;
    delete hotel.providerListingId;
    const total = customerPackageTotal(hotel.total, fee);
    if (total === null || !validAmount(total) || total <= 0) throw new Error("Preço final inválido.");
    hotel.total = total;
  }
  return { payload: encodeProposal(pub), cents: pub.hotels.map(hotel => Math.round(hotel.total * 100)) };
}
