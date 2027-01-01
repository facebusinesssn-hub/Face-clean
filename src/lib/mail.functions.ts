import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const orderId = z.number().int().positive();
export const manageQuoteMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.discriminatedUnion("action", [
      z.object({ action: z.literal("status"), ids: z.array(orderId).max(20) }),
      z.object({ action: z.literal("send"), id: orderId }),
    ]),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const role = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (role.error || role.data !== true) throw new Error("Accès réservé.");
    const { mailMode, acceptedIds, deliverQuote } = await import("./quote-mail.server");
    if (data.action === "status")
      return { mode: mailMode(), sent: await acceptedIds(data.ids), result: null };
    const { data: order, error } = await supabase
      .from("orders")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error || !order) throw new Error("Commande introuvable.");
    return { mode: mailMode(), sent: [] as number[], result: await deliverQuote(order) };
  });
