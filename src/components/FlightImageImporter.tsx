import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ImagePlus, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeFlightImage, type FlightImageExtraction } from "@/lib/flight-image.functions";

const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error("Não foi possível abrir a imagem."));
  reader.onload = () => resolve(String(reader.result ?? ""));
  reader.readAsDataURL(file);
});

export function FlightImageImporter({
  direction,
  onImported,
}: {
  direction: "out" | "back";
  onImported: (data: FlightImageExtraction) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const analyze = useServerFn(analyzeFlightImage);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<FlightImageExtraction | null>(null);

  const processFile = async (file?: File) => {
    if (!file) return;
    setMessage("");
    setPreview(null);

    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      setMessage("Use uma imagem PNG, JPG ou WebP.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setMessage("A imagem deve ter no máximo 6 MB.");
      return;
    }

    setBusy(true);
    try {
      const imageDataUrl = await readAsDataUrl(file);
      const result = await analyze({ data: { imageDataUrl, directionHint: direction } });
      setPreview(result);
      setMessage("Leitura local concluída. Confira a prévia antes de importar.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível analisar a imagem.";
      setMessage(/Unauthorized: (?:Invalid token|No Supabase session token)/i.test(message)
        ? "A sessão do sistema não foi aceita. Saia, entre novamente e reenvie o print."
        : message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const dateLabel = (date: string | null) => date ? date.split("-").reverse().join("/") : "A confirmar";
  const currency = (price: number) => price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const ready = !!preview?.legs.length && preview.legs.every(leg =>
    leg.from && leg.to && leg.departureDate && leg.departure && leg.arrival);

  return (
    <div className="mt-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={event => void processFile(event.target.files?.[0])}
      />

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="min-h-9 gap-2 rounded-xl border-primary/30 text-primary hover:bg-primary/5"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        {busy ? "Lendo imagem..." : "Adicionar por imagem"}
        {!busy && <Sparkles className="h-3.5 w-3.5" />}
      </Button>

      {preview && (
        <section aria-label="Prévia do voo lido" className="mt-3 space-y-3 rounded-lg border bg-card p-3 text-sm">
          <p className="font-semibold">Prévia da leitura</p>
          {preview.legs.map((leg, index) => (
            <div key={index} className="space-y-1 border-b pb-2 last:border-0">
              <p className="font-medium">{leg.direction === "back" ? "Volta" : leg.direction === "out" ? "Ida" : "Trecho"} · {leg.airline || "Companhia a confirmar"}</p>
              <p>{leg.from || "Origem a confirmar"} → {leg.to || "Destino a confirmar"} · {dateLabel(leg.departureDate)}</p>
              <p>Saída: {leg.departure || "A confirmar"} · Chegada: {leg.arrival || "A confirmar"}</p>
              <p>Voo: {leg.flightNumber || "A confirmar"} · {leg.stops || "Conexão a confirmar"}</p>
              {leg.farePrice != null && <p>Tarifa exibida no cartão: {currency(leg.farePrice)}. Não é o total do pacote.</p>}
            </div>
          ))}
          {preview.totalPrice != null && <p>Total indicado na imagem: {currency(preview.totalPrice)}</p>}
          {!ready && <p role="status" className="text-muted-foreground">Não foi possível confirmar rota, data ou horário. Use outra captura ou preencha o voo manualmente.</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={!ready || busy} onClick={() => {
              if (!ready || !preview) return;
              onImported(preview);
              setPreview(null);
              setMessage("✓ Voo importado após revisão.");
            }}>Usar dados do print</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => { setPreview(null); setMessage(""); }}>Descartar</Button>
          </div>
        </section>
      )}
      {message && (
        <p role="status" className={`mt-1 text-xs ${message.startsWith("✓") ? "text-emerald-700" : "text-muted-foreground"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
