import { execFile } from "node:child_process";
import { resolve } from "node:path";
import type { FlightImageAiExtraction } from "./flight-image-ai.server";

type LocalLeg = FlightImageAiExtraction["legs"][number] & { journeyDuration?: string | null; farePrice?: number | null };
type LocalExtraction = Omit<FlightImageAiExtraction, "legs"> & { legs: LocalLeg[] };

let active = 0;

export async function extractFlightFromImageLocally(imageDataUrl: string): Promise<LocalExtraction> {
  const match = /^data:image\/(?:png|jpe?g|webp);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(imageDataUrl);
  if (!match) throw new Error("Envie uma imagem PNG, JPG ou WebP.");
  const image = Buffer.from(match[1], "base64");
  if (!image.length || image.length > 6_000_000) throw new Error("Use uma captura de até 6 MB.");
  if (active >= 2) throw new Error("O leitor local está ocupado. Tente novamente em instantes.");

  active++;
  try {
    const script = resolve(process.cwd(), "scripts/flight_image_local.py");
    const output = await new Promise<string>((accept, reject) => {
      const child = execFile("python3", [script], {
        timeout: 22_000,
        maxBuffer: 64_000,
        env: { PATH: "/usr/local/bin:/usr/bin:/bin", OMP_THREAD_LIMIT: "1" },
      }, (error, stdout) => {
        if (error) {
          reject(new Error("Não consegui processar a imagem com o leitor local. Tente uma captura mais nítida ou preencha manualmente."));
          return;
        }
        accept(stdout);
      });
      child.stdin?.on("error", () => { /* execFile reports premature exit in the callback. */ });
      child.stdin?.end(image);
    });
    const result = JSON.parse(output) as LocalExtraction | null;
    if (!result) throw new Error("O leitor local ainda não reconhece este formato. Preencha os campos manualmente.");
    return result;
  } finally {
    active--;
  }
}
