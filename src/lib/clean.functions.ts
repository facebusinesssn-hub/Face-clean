import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { orderSchema, totalRange } from "./clean";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";
export const getSite = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const [p, s] = await Promise.all([
    client.from("plans").select("*").order("position"),
    client.from("site_settings").select("*").eq("id", 1).single(),
  ]);
  if (p.error || s.error)
    throw new Error("Les offres ne sont pas disponibles. Réessaie dans un instant.");
  const settings = s.data;
  const paths = [
    settings.logo_url,
    settings.hero_video,
    settings.before_image,
    settings.after_image,
    ...(Array.isArray(settings.hero_images) ? settings.hero_images : []),
    ...(Array.isArray(settings.gallery_images) ? settings.gallery_images : []),
  ]
    .filter((v): v is string => typeof v === "string" && v.startsWith("storage:"))
    .map((v) => v.slice(8));
  const urls: Record<string, string> = {};
  if (paths.length) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.storage.from("clean-media").createSignedUrls(paths, 3600);
    for (const item of result.data ?? [])
      if (item.path && item.signedUrl) urls[`storage:${item.path}`] = item.signedUrl;
  }
  const resolve = (v: string) => urls[v] ?? (v.startsWith("storage:") ? "" : v);
  const arr = (v: unknown) =>
    Array.isArray(v)
      ? v
          .filter((i): i is string => typeof i === "string")
          .map(resolve)
          .filter(Boolean)
      : [];
  return {
    plans: p.data,
    settings: {
      ...settings,
      logo_url: resolve(settings.logo_url),
      hero_video: resolve(settings.hero_video),
      before_image: resolve(settings.before_image),
      after_image: resolve(settings.after_image),
      hero_images: arr(settings.hero_images),
      gallery_images: arr(settings.gallery_images),
    },
  };
});
export const createOrder = createServerFn({ method: "POST" })
  .inputValidator(orderSchema)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: plan, error: pe } = await supabaseAdmin
      .from("plans")
      .select("*")
      .eq("id", data.plan_id)
      .single();
    if (pe || !plan) throw new Error("Choisis une formule valide.");
    const totals = totalRange(plan, data.pairs);
    const existing = await supabaseAdmin
      .from("orders")
      .select("*")
      .eq("request_id", data.request_id)
      .maybeSingle();
    if (existing.data) return existing.data;
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .insert({ ...data, plan_name: plan.name, min_total: totals.min, max_total: totals.max })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") {
        const retry = await supabaseAdmin
          .from("orders")
          .select("*")
          .eq("request_id", data.request_id)
          .single();
        if (retry.data) return retry.data;
      }
      throw new Error("Ton devis n’a pas pu être enregistré. Réessaie.");
    }
    // Only a successful new insert sends mail. A saved quote remains valid if delivery fails.
    try {
      const { deliverQuote } = await import("./quote-mail.server");
      const result = await deliverQuote(order, true);
      if (result !== "accepted") console.warn("Face Clean mail", order.id, result);
    } catch {
      console.warn("Face Clean mail unavailable", order.id);
    }
    return order;
  });

export const getOrdersByRequestIds = createServerFn({ method: "POST" })
  .inputValidator(z.array(z.uuid()).max(100))
  .handler(async ({ data }) => {
    if (data.length === 0) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: orders, error } = await supabaseAdmin
      .from("orders")
      .select("*")
      .in("request_id", data)
      .order("id", { ascending: false });
    if (error) throw new Error("Impossible de charger l’historique des devis.");
    return orders ?? [];
  });

export const verifyAdminCode = createServerFn({ method: "POST" })
  .inputValidator(z.string().regex(/^[0-9]{4}$/))
  .handler(async ({ data }) => {
    return !!process.env["ADMIN_ACCESS_CODE"] && data === process.env["ADMIN_ACCESS_CODE"];
  });
