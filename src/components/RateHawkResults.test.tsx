import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RateHawkResults } from "./RateHawkResults";
import { mapRateHawkQuotes, rateHawkSample } from "@/lib/ratehawk-quotes";

const payment = (currency: string, amount: string) => ({ show_currency_code: currency, show_amount: amount,
  tax_data: { taxes: [{ currency_code: "USD", amount: "13", included_by_supplier: false }] } });
const rate = (...types: ReturnType<typeof payment>[]) => ({ room_name: "Quarto duplo", payment_options: { payment_types: types } });
const sample = { data: { hotels: [{ hid: 10004834, rates: [rate(payment("USD", "354.00")), rate(payment("USD", "0")), rate(payment("BRL", "10.00"))] },
  { hid: 999, rates: [rate(payment("USD", "1.00"))] }] } };

describe("RateHawk", () => {
  it("shows only correctly matched CDN photos in sandbox results", () => {
    const photos = ["https://cdn.ratehawk.net/t/{size}/content/ab/photo.jpeg", "https://cdn.worldota.net/t/{size}/extranet/ab/second.jpeg", "https://example.org/not-our-hotel.jpg"];
    const quotes = mapRateHawkQuotes(sample, [{ ...rateHawkSample, photos }], "USD");
    expect(quotes[0]?.photos).toEqual(["https://cdn.ratehawk.net/t/640x400/content/ab/photo.jpeg", "https://cdn.worldota.net/t/640x400/extranet/ab/second.jpeg"]);
    render(<RateHawkResults destination="Rio de Janeiro" result={{ sandbox: true, quotes }} loading={false} onSearch={vi.fn()} onSelect={vi.fn()} selected={[]} />);
    expect(screen.getAllByRole("img", { name: /Conrad Los Angeles/ })).toHaveLength(2);
    expect(screen.getByText(/não consulta Rio de Janeiro/)).toBeVisible();
  });
  it("keeps the stay total, external tax and currency without including other hotels", () => {
    const quotes = mapRateHawkQuotes(sample, [rateHawkSample], "USD");
    expect(quotes).toHaveLength(1);
    expect(quotes[0]).toMatchObject({ amount: 354, currency: "USD", taxes: [{ included: false, amount: "13" }] });
    expect(mapRateHawkQuotes(sample, [rateHawkSample], "BRL").map(q => q.amount)).toEqual([10]);
  });

  it("allows sandbox selection only in the internal preview", () => {
    const quotes = mapRateHawkQuotes(sample, [rateHawkSample], "USD");
    const onSelect = vi.fn();
    render(<RateHawkResults result={{ sandbox: true, quotes }} loading={false} onSearch={vi.fn()} onSelect={onSelect} selected={[]} renderPreview={q => <p>Visão cliente: {q.name}</p>} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver na prévia" }));
    expect(screen.getByText(/Visão cliente/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Adicionar à proposta" })).not.toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("lets the seller add a real BRL quote", () => {
    const quotes = mapRateHawkQuotes(sample, [rateHawkSample], "BRL");
    const onSelect = vi.fn();
    render(<RateHawkResults result={{ sandbox: false, quotes }} loading={false} onSearch={vi.fn()} onSelect={onSelect} selected={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar à proposta" }));
    expect(onSelect).toHaveBeenCalledWith(quotes[0]);
  });
});

