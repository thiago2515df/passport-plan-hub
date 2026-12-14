import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RateHawkQuote } from "./ratehawk-quotes";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
});
const schema = z.object({
  destination: z.string().trim().min(2).max(200), checkin: day, checkout: day,
  rooms: z.array(z.object({ adults: z.number().int().min(1).max(9),
    childAges: z.array(z.number().int().min(0).max(17)).max(9),
  })).min(1).max(9),
}).refine(x => {
  const nights = (Date.parse(x.checkout) - Date.parse(x.checkin)) / 86_400_000;
  return nights >= 1 && nights <= 30;
}, "Confira as datas da hospedagem (de 1 a 30 noites).");
export const searchRateHawk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => schema.parse(value))
  .handler(async ({ data, context }): Promise<{ sandbox: boolean; quotes: RateHawkQuote[]; error?: string }> => {
    const { assertSearchPermission } = await import("./access.server");
    await assertSearchPermission(context.supabase, context.userId, "search_hotels");
    try {
      const { rateHawkSearch } = await import("./ratehawk-quotes.server");
      return await rateHawkSearch(data);
    } catch (error) {
      return { sandbox: true, quotes: [], error: error instanceof Error ? error.message : "A RateHawk não respondeu." };
    }
  });

