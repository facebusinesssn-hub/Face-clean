import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { preview, sample, sampleQuote } from "@/lib/preview";
import { useState, useEffect } from "react";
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
  priceRange,
  totalRange,
  orderSchema,
  whatsappMessage,
  type Order,
} from "@/lib/clean";
import { invoiceBlob, downloadInvoice } from "@/lib/invoice";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
const siteQuery = queryOptions({
  queryKey: ["site"],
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
          "Nettoyage de sneakers à Dakar dès 500 FCFA. Choisis ton forfait, génère ton devis et confie tes paires à Face Clean.",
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
  const navigate = Route.useNavigate();
  const { formule } = Route.useSearch();
  const selected = plans.find((p) => p.id === formule) ?? plans[0];
  const [slide, setSlide] = useState(0);
  const [compare, setCompare] = useState(50);
  const [pairs, setPairs] = useState(1);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [pdf, setPdf] = useState<Blob | null>(null);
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
  const images = settings.hero_images.length
    ? settings.hero_images
    : ["/images/soin-7709.jpg", "/images/soin-7758.jpg", "/images/soin-7711.jpg"];
  const gallery = settings.gallery_images.length
    ? settings.gallery_images
    : ["/images/soin-7756.jpg", "/images/soin-7755.jpg", "/images/soin-7710.jpg"];
  const totals = selected ? totalRange(selected, pairs) : { min: 0, max: 0 };
  const submit = useServerFn(createOrder);
  const mutation = useMutation({
    mutationFn: preview ? sampleQuote : submit,
    onSuccess: async (o) => {
      const storage = preview ? sessionStorage : localStorage;
      const key = "faceclean-request-ids";
      let ids: string[] = [];
      try {
        ids = JSON.parse(storage.getItem(key) ?? "[]");
      } catch {
        ids = [];
      }
      storage.setItem(key, JSON.stringify([...new Set([...ids, o.request_id])]));
      setOrder(o);
      try {
        setPdf(await invoiceBlob(o, settings.logo_url));
      } catch {
        setError("Devis enregistré. Le PDF n’a pas pu être préparé ; réessaie son téléchargement.");
      }
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Réessaie dans un instant."),
  });
  const choose = (id: string) => {
    navigate({ to: ".", search: { formule: id }, replace: true });
    setOrder(null);
    setPdf(null);
    setRequestId(crypto.randomUUID());
    requestAnimationFrame(() => {
      document.getElementById("devis")?.scrollIntoView({ block: "start", behavior: "auto" });
    });
  };
  return (
    <div className="site-shell">
      <header className="topbar wrap">
        <a href="#accueil" aria-label="Face Clean, accueil">
          <img className="brand-logo" src="/images/logo-face-clean-1080.png" alt="Face Clean" />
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
              <img
                src={images[slide] ?? images[0]}
                alt={
                  [
                    "Nettoyage d’une Jordan à la brosse avec des gants orange",
                    "Brossage à la main d’une chaussure en cuir brun",
                    "Jordan blanche et bleue avant et après nettoyage",
                  ][slide]
                }
                style={{ objectPosition: ["50% 50%", "50% 68%", "50% 42%"][slide] }}
                fetchPriority="high"
                width={736}
                height={920}
              />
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
                <span>
                  0{slide + 1}
                  <span className="carousel-total"> / 0{images.length}</span>
                </span>
                <div>
                  <button
                    type="button"
                    aria-label="Photo précédente"
                    onClick={() => setSlide((slide - 1 + images.length) % images.length)}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Photo suivante"
                    onClick={() => setSlide((slide + 1) % images.length)}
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
                <article className="plan-card" key={p.id}>
                  <span className="plan-number">0{i + 1}</span>
                  <h3>{p.name}</h3>
                  <p>{p.description}</p>
                  <div className="plan-price plan-price-from">
                    <small>À partir de</small>
                    <strong>{money([1000, 1500, 2000][i] ?? p.min_price)} FCFA</strong>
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
                  <button className="button outline" onClick={() => choose(p.id)}>
                    Choisir <ArrowUpRight size={18} />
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
              <strong>{money(plans.find((p) => p.id === "mensuel")?.min_price ?? 10000)}</strong>
              <span>FCFA / mois</span>
              <small>
                Avec corrections (recoudre, recoller) :<br />
                {priceRange(
                  plans.find((p) => p.id === "reparations")?.min_price ?? 12000,
                  plans.find((p) => p.id === "reparations")?.max_price ?? 15000,
                )}
              </small>
            </div>
            <button className="button ink" onClick={() => choose("mensuel")}>
              Choisir <ArrowUpRight size={20} />
            </button>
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
                <div className="quote-success">
                  <Check size={34} />
                  <h3>Ton devis est prêt !</h3>
                  <p>
                    Facture n° {order.id} · {order.plan_name}
                  </p>
                  <strong>{priceRange(order.min_total, order.max_total)}</strong>
                  <button
                    className="button primary"
                    onClick={async () => {
                      const blob = pdf ?? (await invoiceBlob(order, settings.logo_url));
                      setPdf(blob);
                      downloadInvoice(blob, order.id);
                    }}
                  >
                    Télécharger ma facture PDF <FileText size={18} />
                  </button>
                  {/^221\d{9}$/.test(settings.whatsapp_number) ? (
                    <a
                      className="button ink"
                      href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(whatsappMessage(order))}`}
                    >
                      Envoyer sur WhatsApp <ArrowUpRight size={18} />
                    </a>
                  ) : (
                    <p className="small-note">
                      {preview
                        ? "Simulation conservée dans cet onglet uniquement."
                        : "Le numéro WhatsApp Face Clean est en cours de confirmation. Ton devis est bien enregistré."}
                    </p>
                  )}
                  <button
                    className="text-button"
                    onClick={() => {
                      setOrder(null);
                      setPdf(null);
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
                  <Select value={selected?.id ?? ""} onValueChange={choose}>
                    <SelectTrigger id="formule">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="form-row">
                    <div>
                      <label htmlFor="pairs">Nombre de paires</label>
                      <input
                        id="pairs"
                        type="number"
                        min="1"
                        max="100"
                        value={pairs}
                        onChange={(e) =>
                          setPairs(Math.max(1, Math.min(100, Number(e.target.value))))
                        }
                        required
                      />
                    </div>
                    <div>
                      <label>Prix indicatif</label>
                      <div className="indicative-price">{priceRange(totals.min, totals.max)}</div>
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
                    {mutation.isPending ? "Préparation de ton devis…" : "Générer mon devis"}{" "}
                    <ArrowUpRight size={20} />
                  </button>
                  <small className="form-disclaimer">
                    Le prix final dépend de la paire et de son état.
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
                src="/images/logo-face-clean-blanc-1080.png?v=2"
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
