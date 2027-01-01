import { Buffer } from "node:buffer";
import { priceRange, type Order } from "./clean";
import { invoiceBlob } from "./invoice";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const recipient = "facebusiness.sn@gmail.com";
const bucket = () => supabaseAdmin.storage.from("clean-media");
const folder = (id: number) => "mail-receipts/" + Math.floor(id / 100);
export function mailMode() {
  if (!process.env["RESEND_API_KEY"]?.trim()) return "off";
  return process.env["FACE_CLEAN_FROM"]?.trim() ? "configured" : "test";
}

// A receipt contains only the provider's message id. Never store the client or PDF here.
export async function acceptedIds(ids: number[]) {
  const groups = [...new Set(ids.map(folder))];
  const files = await Promise.all(
    groups.map(async (group) => {
      const { data, error } = await bucket().list(group, { limit: 100 });
      if (error) throw new Error("État des e-mails indisponible.");
      return data.map((file) => group + "/" + file.name);
    }),
  );
  const sent = new Set(files.flat());
  return ids.filter((id) => sent.has(folder(id) + "/" + id + ".json"));
}

function line(value: string) {
  return value.replace(/[\r\n\t]+/g, " ").trim() || "Non précisé";
}

export async function deliverQuote(order: Order, fresh = false) {
  const key = process.env["RESEND_API_KEY"]?.trim();
  if (!key) return "off" as const;
  try {
    if (!fresh && (await acceptedIds([order.id])).length) return "accepted" as const;
    const sender = process.env["FACE_CLEAN_FROM"]?.trim() || "onboarding@resend.dev";
    const text = [
      "FACE CLEAN · Dakar",
      "Devis n° " +
        order.id +
        " du " +
        new Date(order.created_at).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" }),
      "",
      "Client : " + line(order.customer_name),
      "Téléphone / WhatsApp : " + line(order.phone),
      "Adresse de collecte : " + line(order.address),
      "Formule : " + line(order.plan_name),
      "Nombre de paires : " + order.pairs,
      "Marque / modèle : " + line(order.model),
      "Montant : " + priceRange(order.min_total, order.max_total),
      "Note du client : " + line(order.note),
    ].join("\n");
    const pdf = await invoiceBlob(order, "");
    const body = JSON.stringify({
      from: "Face Clean <" + sender + ">",
      to: [recipient],
      subject: "Face Clean · Devis n° " + order.id,
      text,
      attachments: [
        {
          filename: "Face-Clean-devis-" + order.id + ".pdf",
          content: Buffer.from(await pdf.arrayBuffer()).toString("base64"),
        },
      ],
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      let response: Response;
      try {
        response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(4000),
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
            "Idempotency-Key": "faceclean/quote/" + order.id,
          },
          body,
        });
      } catch {
        if (attempt) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }
      if (response.ok) {
        const result = await response.json();
        if (!result?.id) return "unknown" as const;
        const receipt = await bucket().upload(
          folder(order.id) + "/" + order.id + ".json",
          JSON.stringify({ id: result.id }),
          { contentType: "application/json", upsert: true },
        );
        return receipt.error ? ("unknown" as const) : ("accepted" as const);
      }
      if (response.status === 409) return "unknown" as const;
      if (response.status < 500 && response.status !== 429) return "rejected" as const;
      if (!attempt) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return "unknown" as const;
  } catch {
    return "unknown" as const;
  }
}
