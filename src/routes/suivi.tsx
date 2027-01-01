import { historyIds, progress, steps } from "@/lib/order-history";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useLiveSite, useTracking } from "@/lib/live";
import { priceRange } from "@/lib/clean";
import { ArrowLeft, CalendarDays, Check, PackageCheck, ReceiptText, Sparkles } from "lucide-react";
import { preview } from "@/lib/preview";
export const Route = createFileRoute("/suivi")({
  component: Suivi,
  head: () => ({ meta: [{ title: "Mes commandes — Face Clean" }] }),
});

function Suivi() {
  useLiveSite();
  const [ids, setIds] = useState<string[] | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 20;
  useEffect(() => {
    const sync = () => {
      setIds(historyIds().reverse());
      setPage(0);
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const tracking = useTracking(ids?.slice(page * pageSize, (page + 1) * pageSize) ?? []);
  const orders = tracking.data ?? [];
  const loaded = ids !== null && (!ids.length || !tracking.isPending);
  const [pdfError, setPdfError] = useState("");
  const message = tracking.isError ? "Impossible de charger l’historique." : pdfError;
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
          <p>
            {preview
              ? "Simulation conservée dans cet onglet."
              : "Retrouve ici les devis créés dans ce navigateur, même après la livraison."}
          </p>
        </div>
      </section>
      <div className="wrap tracking-content">
        {!loaded ? (
          <section className="tracking-empty">
            <p>Chargement de tes devis…</p>
          </section>
        ) : tracking.isError && !orders.length ? (
          <section className="tracking-empty">
            <button className="button primary" onClick={() => void tracking.refetch()}>
              Réessayer
            </button>
          </section>
        ) : orders.length === 0 ? (
          <section className="tracking-empty">
            <span>
              <ReceiptText size={34} />
            </span>
            <h2>Aucun devis sur cet appareil</h2>
            <p>Crée un devis depuis la page d’accueil. Tu le retrouveras ici sur ce navigateur.</p>
            <Link className="button primary" to="/" hash="devis">
              Créer un devis <ArrowLeft className="tracking-empty-arrow" size={18} />
            </Link>
          </section>
        ) : (
          <div className="tracking-list">
            {orders.map((order) => {
              const index = progress(order.stage).index;
              const current = steps[index] ?? steps[0];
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
                    {steps.map((stage, i) => (
                      <div
                        className={
                          i < index
                            ? "tracking-step complete"
                            : i === index
                              ? "tracking-step active"
                              : "tracking-step"
                        }
                        key={stage.label}
                        aria-current={i === index ? "step" : undefined}
                      >
                        <div className="tracking-step-marker">
                          {i <= index ? <Check size={17} /> : i + 1}
                        </div>
                        <div className="tracking-step-copy">
                          <strong>{stage.label}</strong>
                          <span>{stage.detail}</span>
                          {i === 3 && order.delivered_at && (
                            <small>
                              Le {new Date(order.delivered_at).toLocaleDateString("fr-FR")}
                            </small>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {!preview && (
                    <button
                      className="fc-order-pdf"
                      type="button"
                      aria-label={"Télécharger le devis n° " + order.id + " en PDF"}
                      onClick={async () => {
                        setPdfError("");
                        try {
                          const { invoiceBlob, downloadInvoice } = await import("@/lib/invoice");
                          downloadInvoice(await invoiceBlob(order, ""), order.id);
                        } catch {
                          setPdfError("Impossible de télécharger le devis. Réessaie.");
                        }
                      }}
                    >
                      <ReceiptText size={17} /> Télécharger le devis PDF
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
        {ids && ids.length > pageSize && (
          <nav className="fc-pages" aria-label="Pages des commandes">
            <button
              className="button outline"
              disabled={!page}
              onClick={() => {
                setPage(page - 1);
                window.scrollTo(0, 0);
              }}
            >
              Précédente
            </button>
            <span>
              {page + 1} / {Math.ceil(ids.length / pageSize)}
            </span>
            <button
              className="button outline"
              disabled={(page + 1) * pageSize >= ids.length}
              onClick={() => {
                setPage(page + 1);
                window.scrollTo(0, 0);
              }}
            >
              Suivante
            </button>
          </nav>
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
