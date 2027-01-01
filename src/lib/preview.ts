import { totalRange, type Order, type Plan, type Settings } from "./clean";
export const preview =
  !import.meta.env["VITE_SUPABASE_URL"] || !import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
export const sample: { settings: Settings & {hero_images:string[];gallery_images:string[]}; plans: Plan[] } = {
  settings: {
    id: 1,
    hero_images: [],
    gallery_images: [],
    logo_url: "",
    hero_video: "",
    before_image: "/images/avant.webp",
    after_image: "/images/apres.webp",
    boutique_url: "https://faceboutique.vercel.app",
    whatsapp_number: "",
  },
  plans: [
    {
      id: "exterieur",
      name: "Nettoyage extérieur",
      description: "Un coup de propre à l’extérieur, pour repartir du bon pied.",
      min_price: 500,
      max_price: 1000,
      position: 1,
    },
    {
      id: "confort",
      name: "Nettoyage confort",
      description: "Extérieur, intérieur léger, semelles et lacets. Rien n’est oublié.",
      min_price: 1000,
      max_price: 1500,
      position: 2,
    },
    {
      id: "360",
      name: "Nettoyage 360°",
      description: "Un nettoyage complet, avec teinte. Une vraie seconde vie.",
      min_price: 1500,
      max_price: 2000,
      position: 3,
    },
    {
      id: "mensuel",
      name: "Le rendez-vous mensuel",
      description: "On récupère tes paires chaque semaine, pendant un mois.",
      min_price: 10000,
      max_price: 10000,
      position: 4,
    },
    {
      id: "reparations",
      name: "Mensuel + corrections",
      description: "L’abonnement avec corrections : recoudre et recoller.",
      min_price: 12000,
      max_price: 15000,
      position: 5,
    },
  ],
};
const key = "fc-demo";
export const sampleOrders = async ({ data }: { data: string[] }): Promise<Order[]> =>
  JSON.parse(sessionStorage.getItem(key) ?? "[]").filter((row: Order) =>
    data.includes(row.request_id),
  );
export async function sampleQuote({
  data,
}: {
  data: Pick<
    Order,
    "request_id" | "plan_id" | "pairs" | "customer_name" | "phone" | "address" | "model" | "note"
  >;
}): Promise<Order> {
  const plan = sample.plans.find((p) => p.id === data.plan_id);
  if (!plan) throw new Error("Choisis une formule valide.");
  const range = totalRange(plan, data.pairs);
  const items: Order[] = JSON.parse(sessionStorage.getItem(key) ?? "[]");
  const order = {
    ...data,
    id: items.length + 1,
    stage: "devis",
    status: "test",
    created_at: new Date().toISOString(),
    plan_name: plan.name,
    min_total: range.min,
    max_total: range.max,
    cleaning_at: null,
    cleaning_due: null,
    collected_at: null,
    collection_due: null,
    delivered_at: null,
    ready_at: null,
    ready_due: null,
    user_id: null,
  };
  if (!items.some((o) => o.request_id === data.request_id)) {
    sessionStorage.setItem(
      key,
      JSON.stringify(
        [
          { ...order, phone: "", customer_name: "", address: "", model: "", note: "" },
          ...items,
        ].slice(0, 100),
      ),
    );
  }
  return order;
}
