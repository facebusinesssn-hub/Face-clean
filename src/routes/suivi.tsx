import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CalendarDays, Check, PackageCheck, ReceiptText, Sparkles } from "lucide-react";
import { getOrdersByRequestIds } from "@/lib/clean.functions";
import type { Database } from "@/integrations/supabase/types";

type Order = Database["public"]["Tables"]["orders"]["Row"];
import { preview, sampleOrders } from "@/lib/preview";
const STORAGE_KEY = "faceclean-request-ids";
const stages = [
  { id: "devis", label: "Devis créé", detail: "Votre devis a été enregistré." },
  { id: "collectee", label: "Paire récupérée", detail: "La paire est prise en charge." },
  { id: "nettoyage", label: "Nettoyage en cours", detail: "Votre paire est en traitement." },
  { id: "prete", label: "Paire prête", detail: "Le nettoyage est terminé." },
  { id: "remise", label: "Paire remise", detail: "La paire est disponible pour récupération." },
] as const;

export const Route = createFileRoute("/suivi")({
  component: Suivi,
  head: () => ({ meta: [{ title: "Mes commandes — Face Clean" }] }),
});

function Suivi() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const remoteOrders = useServerFn(getOrdersByRequestIds);
  const fetchOrders = preview ? sampleOrders : remoteOrders;
  useEffect(() => {
    let ids: string[] = [];
    try {
      ids = JSON.parse(
        (preview ? sessionStorage : localStorage).getItem(STORAGE_KEY) ?? "[]",
      ).filter((id: string) => typeof id === "string");
    } catch {
      ids = [];
    }
    fetchOrders({ data: [...new Set(ids)] })
      .then(setOrders)
      .catch((e) =>
        setMessage(e instanceof Error ? e.message : "Impossible de charger l’historique."),
      )
      .finally(() => setLoaded(true));
  }, [fetchOrders]);
  return (
    <main className="tracking-page">
      <header className="tracking-header">
        <div className="wrap tracking-header-inner">
          <Link className="tracking-back" to="/">
            <ArrowLeft size={18} /> Retour au site
          </Link>
          <img
            className="tracking-logo"
            src="/images/logo-face-clean-blanc-1080.png"
            alt="Face Clean"
          />
        </div>
      </header>
      <section className="tracking-hero">
        <div className="wrap">
          <span className="tracking-kicker">
            <ReceiptText size={16} /> Historique personnel
          </span>
          <h1>MES COMMANDES</h1>
          <p>Retrouvez vos commandes et suivez chaque étape du soin apporté à vos paires.</p>
        </div>
      </section>
      <div className="wrap tracking-content">
        {!loaded ? (
          <section className="tracking-empty">
            <p>Chargement de vos devis…</p>
          </section>
        ) : orders.length === 0 ? (
          <section className="tracking-empty">
            <span>
              <ReceiptText size={34} />
            </span>
            <h2>Aucun devis sur cet appareil</h2>
            <p>
              Générez un devis depuis la page d’accueil : il apparaîtra automatiquement ici sur ce
              navigateur.
            </p>
            <Link className="button primary" to="/" hash="devis">
              Créer un devis <ArrowLeft className="tracking-empty-arrow" size={18} />
            </Link>
          </section>
        ) : (
          <div className="tracking-list">
            {orders.map((order) => {
              const index = Math.max(
                0,
                stages.findIndex((s) => s.id === order.stage),
              );
              const current = stages[index] ?? stages[0];
              return (
                <article className="tracking-order" key={order.id}>
                  <div className="tracking-order-head">
                    <div>
                      <span className="tracking-order-label">Devis</span>
                      <strong>N° {order.id}</strong>
                    </div>
                    <span className="tracking-status">{current.label}</span>
                  </div>
                  <div className="tracking-order-summary">
                    <div>
                      <PackageCheck size={20} />
                      <span>
                        <small>Formule</small>
                        {order.plan_name}
                      </span>
                    </div>
                    <div>
                      <Sparkles size={20} />
                      <span>
                        <small>Paires</small>
                        {order.pairs}
                      </span>
                    </div>
                    <div>
                      <CalendarDays size={20} />
                      <span>
                        <small>Date</small>
                        {new Date(order.created_at).toLocaleDateString("fr-FR")}
                      </span>
                    </div>
                  </div>
                  <div className="tracking-timeline">
                    {stages.map((stage, i) => (
                      <div
                        className={
                          i < index
                            ? "tracking-step complete"
                            : i === index
                              ? "tracking-step active"
                              : "tracking-step"
                        }
                        key={stage.id}
                      >
                        <div className="tracking-step-marker">
                          {i <= index ? <Check size={17} /> : i + 1}
                        </div>
                        <div className="tracking-step-copy">
                          <strong>{stage.label}</strong>
                          <span>{stage.detail}</span>
                          {stage.id === "collectee" && order.collection_due && (
                            <small>
                              Prévu : {new Date(order.collection_due).toLocaleString("fr-FR")}
                            </small>
                          )}
                          {stage.id === "nettoyage" && order.cleaning_due && (
                            <small>
                              Prévu : {new Date(order.cleaning_due).toLocaleString("fr-FR")}
                            </small>
                          )}
                          {stage.id === "prete" && order.ready_due && (
                            <small>
                              Disponible : {new Date(order.ready_due).toLocaleString("fr-FR")}
                            </small>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      {message && (
        <p role="status" className="admin-message">
          {message}
        </p>
      )}
    </main>
  );
}
