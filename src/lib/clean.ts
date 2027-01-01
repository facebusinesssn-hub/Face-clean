import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
export type Plan = Database["public"]["Tables"]["plans"]["Row"];
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type Settings = Database["public"]["Tables"]["site_settings"]["Row"];
export const orderSchema = z.object({
  request_id: z.uuid(),
  plan_id: z.string().min(1).max(30),
  pairs: z.number().int().min(1).max(100),
  customer_name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/),
  address: z.string().trim().min(3).max(300),
  model: z.string().trim().max(150),
  note: z.string().trim().max(1000),
});
export function totalRange(plan: Pick<Plan, "min_price" | "max_price" | "id">, pairs: number) {
  const multiplier = plan.id === "mensuel" || plan.id === "reparations" ? 1 : pairs;
  // Existing plans store a range. The upper amount matches the advertised price.
  const total = plan.max_price * multiplier;
  return { min: total, max: total };
}
export const money = (n: number) => new Intl.NumberFormat("fr-FR").format(n);
export const priceRange = (min: number, max: number) =>
  min === max ? `${money(min)} FCFA` : `${money(min)} à ${money(max)} FCFA`;
export function whatsappMessage(o: Order) {
  return `Bonjour Face Clean ! Mon devis n° ${o.id}\nFormule : ${o.plan_name}\nNombre de paires : ${o.pairs}\nMarque / modèle : ${o.model || "Non précisé"}\nNom : ${o.customer_name}\nWhatsApp : ${o.phone}\nAdresse : ${o.address}\nTotal indicatif : ${priceRange(o.min_total, o.max_total)}${o.note ? `\nNote : ${o.note}` : ""}`;
}

export const defaultPhotos = {
  hero_images: ["/images/soin-7709.jpg", "/images/soin-7758.jpg", "/images/soin-7711.jpg"],
  gallery_images: ["/images/soin-7756.jpg", "/images/soin-7755.jpg", "/images/soin-7710.jpg"],
};
