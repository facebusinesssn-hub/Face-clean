import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useLiveSite, useTracking } from "@/lib/live";
import { priceRange } from "@/lib/clean";
import { ArrowLeft, CalendarDays, Check, PackageCheck, ReceiptText, Sparkles } from "lucide-react";
import { preview } from "@/lib/preview";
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
  useLiveSite();
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(
        (preview ? sessionStorage : localStorage).getItem(STORAGE_KEY) ?? "[]",
      );
      setIds(
        [...new Set<string>(saved.filter((id: unknown) => typeof id === "string"))].slice(-100),
      );
    } catch {
      setIds([]);
    }
  }, []);
  const tracking = useTracking(ids ?? []);
  const orders = tracking.data ?? [];
  const loaded = ids !== null && (!ids.length || !tracking.isPending);
  const message = tracking.isError ? "Impossible de charger l’historique." : "";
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
                        <br />
                        {priceRange(order.min_total, order.max_total)}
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
