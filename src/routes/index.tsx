import { rememberOrder } from "@/lib/order-history";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { preview, sample, sampleQuote } from "@/lib/preview";
import { useState, useEffect, useRef } from "react";
import useEmblaCarousel from "embla-carousel-react";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Home,
  Layers,
  FileText,
  Heart,
  Check,
  MoveHorizontal,
  History,
} from "lucide-react";
import { getSite, createOrder } from "@/lib/clean.functions";
import {
  money,
  defaultPhotos,
  priceRange,
  totalRange,
  orderSchema,
  whatsappMessage,
  type Order,
} from "@/lib/clean";
import { invoiceBlob, downloadInvoice } from "@/lib/invoice";
import { useTracking, useLiveSite, poll } from "@/lib/live";
const siteQuery = queryOptions({
  queryKey: ["site"],
  refetchInterval: poll,
  refetchOnWindowFocus: "always",
  queryFn: async () => (preview ? sample : getSite()),
});
export const Route = createFileRoute("/")({
  validateSearch: (s): { formule?: string } =>
    typeof s["formule"] === "string" ? { formule: s["formule"] } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(siteQuery),
  head: () => ({
    meta: [
      { title: "Face Clean — Une nouvelle vie pour tes sneakers à Dakar" },
      {
        name: "description",
        content:
          "Nettoyage de sneakers à Dakar. Choisis ton forfait, génère ton devis et confie tes paires à Face Clean.",
      },
      { property: "og:title", content: "Face Clean — Tes paires reprennent vie." },
      {
        property: "og:description",
        content: "Tes sneakers, notre savoir-faire. Nettoyage et récupération à Dakar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FaceClean,
});
function FaceClean() {
  const {
    data: { plans, settings },
  } = useSuspenseQuery(siteQuery);
  useLiveSite();
  const { formule } = Route.useSearch();
  const [choice, setChoice] = useState(formule);
  const selected = plans.find((p) => p.id === choice) ?? plans[0];
  const [slide, setSlide] = useState(0);
  const [viewport, carousel] = useEmblaCarousel({ loop: true, watchDrag: !settings.hero_video });
  useEffect(() => {
    if (!carousel) return;
    const update = () => setSlide(carousel.selectedScrollSnap());
    update();
    carousel.on("select", update).on("reInit", update);
    return () => {
      carousel.off("select", update).off("reInit", update);
    };
  }, [carousel]);
  const scrollTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(scrollTimer.current), []);
  const [compare, setCompare] = useState(50);
  const [quantity, setQuantity] = useState("");
  const pairs = Number(quantity);
  const validPairs = Number.isInteger(pairs) && pairs >= 1 && pairs <= 100;
  const [stored, setStored] = useState(true);
  const confirmation = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [created, setOrder] = useState<Order | null>(null);
  const tracked = useTracking(created ? [created.request_id] : []);
  const order = tracked.data?.[0] ?? created;
  const [requestId, setRequestId] = useState("");
  const [navActive, setNavActive] = useState("accueil");
  useEffect(() => {
    setReady(true);
    setRequestId(crypto.randomUUID());
    const sync = () => setNavActive(window.location.hash.slice(1) || "accueil");
    sync();
    window.addEventListener("hashchange", sync);
    if (window.location.hash === "#devis") {
      requestAnimationFrame(() =>
        document.getElementById("devis")?.scrollIntoView({ block: "start", behavior: "auto" }),
      );
    }
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const images = settings.hero_images.length ? settings.hero_images : defaultPhotos.hero_images;
  const gallery = settings.gallery_images.length
    ? settings.gallery_images
    : defaultPhotos.gallery_images;
  const monthly = selected?.id === "mensuel" || selected?.id === "reparations";
  const amount = selected && (quantity === "" || validPairs)
    ? totalRange(selected, quantity === "" ? 1 : pairs).max
    : null;
  const submit = useServerFn(createOrder);
  const mutation = useMutation({
    mutationFn: preview ? sampleQuote : submit,
    onSuccess: (o) => {
      setStored(rememberOrder(o.request_id));
      setOrder(o);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Réessaie dans un instant."),
  });
  useEffect(() => {
    if (!created) return;
    confirmation.current?.focus({ preventScroll: true });
    confirmation.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [created]);
  const choose = (id: string, goToForm = false) => {
    setChoice(id);
    if (goToForm) setQuantity("");
    setOrder(null);
    setError("");
    setRequestId(crypto.randomUUID());
    window.clearTimeout(scrollTimer.current);
    if (goToForm) {
      setNavActive("devis");
      scrollTimer.current = window.setTimeout(() => {
        document
          .querySelector("#devis .quote-card")
          ?.scrollIntoView({
            block: "start",
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          });
      }, 200);
    }
  };
  return (
    <div className="site-shell">
      <header className="topbar wrap">
        <a href="#accueil" aria-label="Face Clean, accueil">
          <img
            className="brand-logo"
            src={settings.logo_url || "/images/logo-face-clean-1080.png"}
            alt="Face Clean"
          />
        </a>
        <div className="location">
          <span className="live-dot" /> DAKAR, SÉNÉGAL
          <span className="location-note"> TES SNEAKERS. NOTRE SAVOIR-FAIRE.</span>
        </div>
      </header>
      <main>
        <section id="accueil" className="hero wrap">
          <div className="hero-copy">
            <h1>
              DONNE UNE
              <br />
              SECONDE VIE
              <br />À TES <span>PAIRES.</span>
            </h1>
            <p>
              Tu as beaucoup de chaussures, mais du mal à les entretenir ? Ça s’arrête ici. Avec
              Face Clean, tes paires reprennent vie.
            </p>
            <a className="button primary" href="#devis">
              Choisir mon forfait <ArrowUpRight size={20} />
            </a>
            <div className="hero-foot">
              <span className="mini-line" /> Nettoyées avec soin. Prêtes à ressortir.
            </div>
          </div>
          <div className="hero-photo">
            {settings.hero_video ? (
              <video src={settings.hero_video} controls loop playsInline poster={images[0]} />
            ) : (
              <div
                className="fc-viewport"
                ref={viewport}
                role="region"
                aria-label="Photos Face Clean"
                aria-roledescription="carrousel"
              >
                <div className="fc-slides">
                  {images.map((image, i) => (
                    <img
                      key={i}
                      src={image}
                      draggable={false}
                      alt={
                        !defaultPhotos.hero_images.includes(image)
                          ? "Soin des chaussures " + (i + 1)
                          : [
                              "Nettoyage d’une Jordan à la brosse avec des gants orange",
                              "Brossage à la main d’une chaussure en cuir brun",
                              "Jordan blanche et bleue avant et après nettoyage",
                            ][defaultPhotos.hero_images.indexOf(image)]
                      }
                      style={{ objectPosition: ["50% 50%", "50% 68%", "50% 42%"][i] ?? "center" }}
                      fetchPriority={i === 0 ? "high" : "auto"}
                      loading={i < 3 ? "eager" : "lazy"}
                    />
                  ))}
                </div>
              </div>
            )}
            <div className="photo-kicker">LE SOIN QUE TES PAIRES MÉRITENT</div>
            <div className="photo-label">
              <span>
                Un peu de soin.
                <br />
                <strong>Beaucoup de différence.</strong>
              </span>
              <ArrowUpRight size={30} />
            </div>
            {!settings.hero_video && (
              <div className="carousel-controls">
                {images[slide] === "/images/soin-7758.jpg" && (
                  <small
                    style={{ position: "absolute", left: "50%", transform: "translateX(-50%)" }}
                  >
                    © rawpixel
                  </small>
                )}
                <span aria-live="polite" aria-atomic="true">
                  {String(slide + 1).padStart(2, "0")}
                  <span className="carousel-total">
                    {" "}
                    / {String(images.length).padStart(2, "0")}
                  </span>
                </span>
                <div>
                  <button
                    type="button"
                    aria-label="Photo précédente"
                    onClick={() => carousel?.scrollPrev()}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Photo suivante"
                    onClick={() => carousel?.scrollNext()}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
            <div className="photo-sticker">
              FRESH
              <br />
              AGAIN ↗
            </div>
          </div>
        </section>
        <div className="brand-strip" aria-label="Nettoyer. Prendre soin. Recommencer. Face Clean.">
          <div className="brand-strip-track">
            {[0, 1].map((copy) => (
              <div className="brand-strip-content" key={copy} aria-hidden={copy === 1}>
                <span>NETTOYER.</span>
                <span>PRENDRE SOIN.</span>
                <span>RECOMMENCER.</span>
                <span>FACE CLEAN.</span>
              </div>
            ))}
          </div>
        </div>
        <section className="comparison-section wrap">
          <div className="comparison-copy">
            <div className="eyebrow">01 / LA DIFFÉRENCE SE VOIT</div>
            <h2>
              MÊME PAIRE.
              <br />
              <span>AUTRE ALLURE.</span>
            </h2>
            <p>
              La poussière, les taches, les traces de la semaine… On s’en occupe. Glisse pour voir
              la différence.
            </p>
            <div className="slide-hint">
              <MoveHorizontal size={21} /> À toi de faire glisser.
            </div>
          </div>
          <div
            id="comparateur"
            className="comparison"
            style={{ "--split": `${compare}%` } as React.CSSProperties}
          >
            <img
              src={settings.before_image || "/images/avant.webp"}
              alt="Paire avant le nettoyage"
            />
            <div className="after-layer">
              <img
                src={settings.after_image || "/images/apres.webp"}
                alt="Paire après le nettoyage"
              />
            </div>
            <span className="compare-tag before-tag">AVANT</span>
            <span className="compare-tag after-tag">APRÈS</span>
            <div className="compare-line">
              <span>
                <ChevronLeft size={18} />
                <ChevronRight size={18} />
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={compare}
              onChange={(e) => setCompare(Number(e.target.value))}
              aria-label="Comparer avant et après"
            />
          </div>
        </section>
        <section id="a-propos" className="about-section">
          <div className="wrap">
            <div className="about-heading">
              <div>
                <div className="eyebrow">02 / ON FAIT QUOI ?</div>
                <h2>
                  ON PREND SOIN
                  <br />
                  DE TES <span>PRÉFÉRÉES.</span>
                </h2>
              </div>
              <div className="about-text">
                <p>
                  On récupère tes paires. On les nettoie sans abîmer la matière. On les remet dans
                  un bon emballage. Et on leur donne une autre vie.
                </p>
                <p>Simplement. Avec le soin qu’elles méritent.</p>
              </div>
            </div>
            <div className="gallery">
              {gallery.map((img, i) => (
                <div key={img + i}>
                  <img
                    src={img}
                    loading="lazy"
                    alt={
                      [
                        "Brosses et accessoires pour l’entretien des chaussures",
                        "Lustrage au chiffon d’un mocassin en cuir",
                        "Jordan noire et grise propre à côté d’une chaussure boueuse",
                      ][i]
                    }
                    style={{ objectPosition: i === 2 ? "50% 69%" : "center" }}
                  />
                  <span>
                    {
                      ["Le souci du détail.", "Chaque matière compte.", "Prêtes pour la suite."][
                        i % 3
                      ]
                    }
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section id="services" className="services-section wrap">
          <div className="section-heading">
            <div>
              <div className="eyebrow">03 / À CHAQUE PAIRE, SON SOIN</div>
              <h2>
                LE BON FORFAIT.
                <br />
                <span>LE BON DÉPART.</span>
              </h2>
            </div>
            <p>
              Choisis ton forfait.
              <br />
              Face Clean s’occupe du reste.
            </p>
          </div>
          <div className="plans-grid">
            {plans
              .filter((p) => p.position < 4)
              .map((p, i) => (
                <article className="plan-card" data-selected={choice === p.id} key={p.id}>
                  <span className="plan-number">0{i + 1}</span>
                  <h3>{p.name}</h3>
                  <p>{p.description}</p>
                  <div className="plan-price plan-price-from">
                    <small>À partir de</small>
                    <strong>{money(p.max_price)} FCFA</strong>
                    <small>/ paire</small>
                  </div>
                  <div className="plan-details">
                    <Check size={15} />{" "}
                    {i === 0
                      ? "Nettoyage externe simple"
                      : i === 1
                        ? "Semelles & lacets inclus"
                        : "Nettoyage complet & teinte"}
                  </div>
                  <button
                    className="button outline"
                    aria-pressed={choice === p.id}
                    onClick={() => choose(p.id, true)}
                  >
                    {choice === p.id ? (
                      <>
                        {" "}
                        Sélectionné <Check size={19} />
                      </>
                    ) : (
                      <>
                        {" "}
                        Choisir <ArrowUpRight size={18} />
                      </>
                    )}
                  </button>
                </article>
              ))}
          </div>
          <article className="subscription">
            <div>
              <div className="eyebrow">POUR LES VRAIS SNEAKER LOVERS</div>
              <h3>
                LE RENDEZ-VOUS
                <br />
                MENSUEL.
              </h3>
              <p>On récupère tes paires chaque semaine pendant un mois.</p>
            </div>
            <div className="subscription-price">
              <strong>{money(plans.find((p) => p.id === "mensuel")?.max_price ?? 10000)}</strong>
              <span>FCFA / mois</span>
              <small>
                Avec corrections (recoudre, recoller) :<br />
                {money(plans.find((p) => p.id === "reparations")?.max_price ?? 15000)} FCFA
              </small>
            </div>
            <div className="monthly-actions">
              <button
                className="button ink"
                aria-pressed={choice === "mensuel"}
                onClick={() => choose("mensuel", true)}
              >
                {choice === "mensuel" ? (
                  <>
                    {" "}
                    Mensuel <Check size={19} />
                  </>
                ) : (
                  <>
                    {" "}
                    Choisir le mensuel <ArrowUpRight size={18} />
                  </>
                )}
              </button>
              <button
                className="button outline"
                aria-pressed={choice === "reparations"}
                onClick={() => choose("reparations", true)}
              >
                {choice === "reparations" ? (
                  <>
                    {" "}
                    Avec corrections <Check size={19} />
                  </>
                ) : (
                  <>
                    {" "}
                    Avec corrections <ArrowUpRight size={18} />
                  </>
                )}
              </button>
            </div>
          </article>
        </section>
        <section id="devis" className="quote-section">
          <div className="wrap quote-grid">
            <div>
              <div className="eyebrow">04 / ON S’OCCUPE DU RESTE</div>
              <h2>
                TES PAIRES
                <br />
                N’ATTENDENT
                <br />
                <span>QUE ÇA.</span>
              </h2>
              <p>
                Quelques infos, un devis, et on se retrouve sur WhatsApp. C’est aussi simple que ça.
              </p>
              <div className="quote-steps">
                <span>
                  01 <b>Choisis ton soin.</b>
                </span>
                <span>
                  02 <b>Génère ton devis.</b>
                </span>
                <span>
                  03 <b>Envoie-le sur WhatsApp.</b>
                </span>
              </div>
            </div>
            <div className="quote-card">
              {order ? (
                <div className="quote-success" ref={confirmation} tabIndex={-1} aria-labelledby="quote-received">
                  <span className="fc-confirm"><Check size={30} /></span>
                  <h3 id="quote-received" role="status">
                    {preview ? "Devis de démonstration" : "Ton devis a bien été reçu !"}
                  </h3>
                  <p>{preview ? "Simulation uniquement, aucun devis transmis." : "Face Clean a enregistré ta demande. Suis son avancement dans Mes commandes."}</p>
                  <p>Devis n° {order.id} · {order.plan_name} · {order.pairs} {order.pairs > 1 ? "paires" : "paire"}</p>
                  <strong>{priceRange(order.min_total, order.max_total)}</strong>
                  {!stored && <p role="alert">Ton navigateur bloque la sauvegarde de l’historique. Télécharge le PDF avant de quitter cette page.</p>}
                  <Link className="button primary" to="/suivi" resetScroll>
                    Mes commandes <ArrowRight size={18} />
                  </Link>
                  <button
                    className="button outline"
                    onClick={async () => {
                      try {
                        downloadInvoice(await invoiceBlob(order, settings.logo_url), order.id);
                      } catch {
                        setError("Impossible de préparer le PDF. Réessaie.");
                      }
                    }}
                  >
                    Télécharger mon devis PDF <FileText size={18} />
                  </button>
                  {/^221\d{9}$/.test(settings.whatsapp_number) ? (
                    <a
                      className="button ink"
                      href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(whatsappMessage(order))}`}
                    >
                      Envoyer sur WhatsApp <ArrowUpRight size={18} />
                    </a>
                  ) : null}
                  <button
                    className="text-button"
                    onClick={() => {
                      setOrder(null);
                      setQuantity("");
                      setError("");
                      setRequestId(crypto.randomUUID());
                    }}
                  >
                    Faire un autre devis
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setError("");
                    const f = new FormData(e.currentTarget);
                    const input = {
                      request_id: requestId,
                      plan_id: selected?.id ?? "",
                      pairs,
                      customer_name: String(f.get("nom") ?? ""),
                      phone: String(f.get("phone") ?? ""),
                      address: String(f.get("adresse") ?? ""),
                      model: String(f.get("model") ?? ""),
                      note: String(f.get("note") ?? ""),
                    };
                    const parsed = orderSchema.safeParse(input);
                    if (!parsed.success) {
                      setError(parsed.error.issues[0]?.message ?? "Vérifie tes informations.");
                      return;
                    }
                    mutation.mutate({ data: parsed.data });
                  }}
                >
                  <h3>Ton devis, en quelques clics.</h3>
                  {preview && <p>Mode démo · Aucun devis ne sera transmis.</p>}
                  <label htmlFor="formule">Ta formule</label>
                  <select
                    id="formule"
                    data-picked={choice === selected?.id}
                    value={selected?.id ?? ""}
                    onChange={(e) => choose(e.currentTarget.value)}
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <div className="form-row">
                    <div>
                      <label htmlFor="pairs">Nombre de paires</label>
                      <input
                        id="pairs"
                        type="number"
                        min="1"
                        max="100"
                        inputMode="numeric"
                        step="1"
                        value={quantity}
                        onChange={(e) => setQuantity(e.currentTarget.value)}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="montant">
                        {quantity === "" ? (monthly ? "Prix par mois" : "Prix par paire") : "Montant du devis"}
                      </label>
                      <output id="montant" className="indicative-price" aria-live="polite">
                        {amount !== null ? money(amount) + " FCFA" : "—"}
                      </output>
                    </div>
                  </div>
                  <label htmlFor="model">
                    Marque / modèle <span>(optionnel)</span>
                  </label>
                  <input
                    id="model"
                    name="model"
                    maxLength={150}
                    placeholder="Ex. Nike Air Force 1"
                  />
                  <small>Si tu ne sais pas, ce n’est pas grave.</small>
                  <div className="form-row">
                    <div>
                      <label htmlFor="nom">Ton nom</label>
                      <input
                        id="nom"
                        name="nom"
                        required
                        minLength={2}
                        maxLength={100}
                        placeholder="Ton prénom et nom"
                        autoComplete="name"
                      />
                    </div>
                    <div>
                      <label htmlFor="phone">Numéro WhatsApp</label>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        required
                        maxLength={20}
                        placeholder="+221 77 000 00 00"
                        autoComplete="tel"
                      />
                    </div>
                  </div>
                  <label htmlFor="adresse">Quartier / adresse de récupération</label>
                  <input
                    id="adresse"
                    name="adresse"
                    required
                    minLength={3}
                    maxLength={300}
                    placeholder="Ex. Ouakam, près du monument"
                    autoComplete="street-address"
                  />
                  <label htmlFor="note">
                    Un détail à nous dire ? <span>(optionnel)</span>
                  </label>
                  <textarea
                    id="note"
                    name="note"
                    maxLength={1000}
                    placeholder="Une tache particulière, une précision…"
                    rows={2}
                  />
                  <button
                    className="button primary"
                    disabled={!ready || mutation.isPending}
                    type="submit"
                  >
                    {mutation.isPending ? "Préparation de ton devis…" : "Passer ma commande"}{" "}
                    <ArrowUpRight size={20} />
                  </button>
                  <small className="form-disclaimer">
                    Les forfaits mensuels sont facturés une seule fois par mois.
                  </small>
                </form>
              )}
              {error && (
                <p role="alert" className="error-message">
                  {error}
                </p>
              )}
            </div>
          </div>
        </section>
        <section className="boutique wrap">
          <div>
            <div className="eyebrow">FACE BOUTIQUE</div>
            <h2>
              ENVIE D’UNE
              <br />
              <span>NOUVELLE PAIRE ?</span>
            </h2>
            <p>Air Jordan, Nike, Adidas. Ta prochaine préférée t’attend.</p>
            <a
              className="button ink"
              href={settings.boutique_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Découvrir FACE Boutique <ArrowUpRight size={19} />
            </a>
          </div>
          <div className="boutique-image">
            <img src="/images/jordan.png" loading="lazy" alt="Sneakers Air Jordan" />
            <span>
              NEW PAIR.
              <br />
              SAME LOVE.
            </span>
          </div>
        </section>
      </main>
      <footer className="footer">
        <div className="wrap footer-main">
          <div>
            <div className="footer-brand">
              <img
                className="footer-logo"
                src={settings.logo_url || "/images/logo-face-clean-blanc-1080.png?v=2"}
                alt="Face Clean"
                onError={(e) => {
                  e.currentTarget.hidden = true;
                  const fallback =
                    e.currentTarget.parentElement?.querySelector(".footer-logo-fallback");
                  fallback?.setAttribute("data-visible", "true");
                }}
              />
              <span className="footer-logo-fallback" data-visible="false">
                FACE CLEAN.
              </span>
            </div>
            <p>Donne une autre vie à tes chaussures.</p>
          </div>
          <div>
            <span className="eyebrow">ON SE RETROUVE ?</span>
            <a href="mailto:facebusiness.sn@gmail.com">
              facebusiness.sn@gmail.com <ArrowUpRight size={14} />
            </a>
            <a href="tel:+221771682443">+221 77 168 24 43</a>
          </div>
          <div>
            <span className="eyebrow">ICI, C’EST DAKAR.</span>
            <p>Dakar, Sénégal</p>
          </div>
        </div>
        <div className="wrap footer-bottom">
          <span>© 2026 Face Clean. Tous droits réservés. Un service Face Business.</span>
          <Link to="/suivi">
            Mes commandes <ArrowUpRight size={12} />
          </Link>
        </div>
      </footer>
      <nav className="bottom-nav" aria-label="Navigation principale">
        {[
          { id: "accueil", label: "Accueil", mobileLabel: "Accueil", Icon: Home },
          { id: "a-propos", label: "À propos", mobileLabel: "À propos", Icon: Heart },
          { id: "services", label: "Services", mobileLabel: "Services", Icon: Layers },
          { id: "devis", label: "Devis", mobileLabel: "Devis", Icon: FileText },
          { id: "suivi", label: "Mes commandes", mobileLabel: "Commandes", Icon: History },
        ].map(({ id, label, mobileLabel, Icon }) =>
          id === "suivi" ? (
            <Link
              key={id}
              to="/suivi"
              onClick={() => setNavActive(id)}
              aria-current={navActive === "suivi" ? "page" : undefined}
            >
              <Icon size={19} />
              <span className="nav-label">
                <span className="nav-label-desktop">{label}</span>
                <span className="nav-label-mobile">{mobileLabel}</span>
              </span>
            </Link>
          ) : (
            <a
              key={id}
              href={`#${id}`}
              onClick={() => setNavActive(id)}
              aria-current={navActive === id ? "page" : undefined}
            >
              <Icon size={19} />
              <span className="nav-label">
                <span className="nav-label-desktop">{label}</span>
                <span className="nav-label-mobile">{mobileLabel}</span>
              </span>
            </a>
          ),
        )}
      </nav>
    </div>
  );
}
