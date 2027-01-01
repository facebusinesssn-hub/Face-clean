import { z } from "zod";
import { preview } from "./preview";

const key = "faceclean-request-ids";
const temporary = new Set<string>();
const storage = () => (preview ? sessionStorage : localStorage);

export function historyIds() {
  let ids: string[] = [];
  try {
    const saved: unknown = JSON.parse(storage().getItem(key) ?? "[]");
    if (Array.isArray(saved)) ids = saved.filter((id) => z.uuid().safeParse(id).success);
  } catch {
    // Browsers can deny storage. Keep access for the current visit.
  }
  return [...new Set([...ids, ...temporary])];
}

export function rememberOrder(id: string) {
  temporary.add(id);
  try {
    storage().setItem(key, JSON.stringify(historyIds()));
    temporary.clear();
    return true;
  } catch {
    return false;
  }
}

export const steps = [
  {
    label: "Devis envoyé",
    detail: "Face Clean a reçu ta demande.",
    action: "Mettre en traitement",
  },
  {
    label: "En traitement",
    detail: "Notre équipe prend en charge ta commande.",
    action: "Marquer comme terminé",
  },
  {
    label: "Terminé",
    detail: "Le soin de tes paires est terminé.",
    action: "Confirmer la livraison",
  },
  { label: "Livré", detail: "Tu as reçu ta commande.", action: "" },
] as const;

// Supabase requires each internal step in sequence, including for older orders.
export function progress(stage: string) {
  switch (stage) {
    case "devis":
      return { index: 0, next: ["collectee"] };
    case "collectee":
      return { index: 1, next: ["nettoyage", "prete"] };
    case "nettoyage":
      return { index: 1, next: ["prete"] };
    case "prete":
      return { index: 2, next: ["remise"] };
    case "remise":
      return { index: 3, next: [] };
    default:
      return { index: 0, next: [] };
  }
}
