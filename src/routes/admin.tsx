import { preview } from "@/lib/preview";
import { verifyAdminCode } from "@/lib/clean.functions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { ArrowLeft, ArrowUpRight, Upload, LogOut, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { priceRange, type Plan, type Settings, type Order } from "@/lib/clean";
import { invoiceBlob, downloadInvoice } from "@/lib/invoice";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
export const Route = createFileRoute("/admin")({
  validateSearch: (s): { onglet?: string } =>
    typeof s["onglet"] === "string" ? { onglet: s["onglet"] } : {},
  head: () => ({
    meta: [
      { title: "Administration — Face Clean" },
      {
        name: "description",
        content: "Espace privé Face Clean : gestion des commandes, tarifs et visuels.",
      },
      { property: "og:title", content: "Administration Face Clean" },
      {
        property: "og:description",
        content: "Gestion privée des commandes et du site Face Clean.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: Admin,
});
function Admin() {
  const [codeUnlocked, setCodeUnlocked] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [mediaTarget, setMediaTarget] = useState("hero_images");
  const queryClient = useQueryClient();
  const navigate = Route.useNavigate();
  const { onglet } = Route.useSearch();
  const tab = ["commandes", "tarifs", "contenus"].includes(onglet ?? "") ? onglet : "commandes";
  const [cursor, setCursor] = useState<number | null>(null);
  const [history, setHistory] = useState<Array<number | null>>([]);
  useEffect(() => {
    if (preview) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const role = useQuery({
    queryKey: ["admin-role", session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", {
        _user_id: session!.user.id,
        _role: "admin",
      });
      if (error) throw error;
      return data;
    },
  });
  const admin = role.data === true;
  const data = useQuery({
    queryKey: ["admin-data", session?.user.id, cursor],
    enabled: admin,
    queryFn: async () => {
      let ordersQuery = supabase
        .from("orders")
        .select("*")
        .order("id", { ascending: false })
        .limit(21);
      if (cursor !== null) ordersQuery = ordersQuery.lt("id", cursor);
      const [p, s, o] = await Promise.all([
        supabase.from("plans").select("*").order("position"),
        supabase.from("site_settings").select("*").eq("id", 1).single(),
        ordersQuery,
      ]);
      if (p.error || s.error || o.error) throw new Error("Impossible de charger les données.");
      return { plans: p.data, settings: s.data, orders: o.data };
    },
  });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-data"] });
    await queryClient.invalidateQueries({ queryKey: ["site"] });
  };
  const savePlan = async (p: Plan, f: FormData) => {
    setBusy(true);
    setMessage("");
    try {
      const min = Number(f.get("min"));
      const max = Number(f.get("max"));
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min)
        throw new Error("Le prix maximum doit être supérieur ou égal au minimum.");
      const { error } = await supabase
        .from("plans")
        .update({ min_price: min, max_price: max })
        .eq("id", p.id);
      if (error) throw error;
      await refresh();
      setMessage("Tarifs enregistrés.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  };
  const saveSettings = async (f: FormData) => {
    setBusy(true);
    setMessage("");
    try {
      const boutique = String(f.get("boutique_url"));
      const url = new URL(boutique);
      if (url.protocol !== "https:") throw new Error("Utilise un lien boutique en https.");
      const wa = String(f.get("whatsapp_number")).replace(/\D/g, "");
      if (wa && !/^221\d{9}$/.test(wa))
        throw new Error(
          "Le numéro WhatsApp doit contenir 221 et les 9 chiffres du numéro sénégalais.",
        );
      const text = (key: string) => String(f.get(key) ?? "").trim();
      const mediaKeys = ["hero_video", "before_image", "after_image", "logo_url"];
      const mediaValues = Object.fromEntries(mediaKeys.map((k) => [k, text(k)]));
      for (const v of Object.values(mediaValues))
        if (
          v &&
          !v.startsWith("storage:") &&
          !v.startsWith("/__l5e/assets-v1/") &&
          !v.startsWith("https://")
        )
          throw new Error("Un média doit être un fichier importé ou un lien https.");
      const list = (k: string) =>
        text(k)
          .split("\n")
          .map((v) => v.trim())
          .filter(Boolean);
      const hero = list("hero_images");
      const gallery = list("gallery_images");
      if (hero.length > 12 || gallery.length > 12)
        throw new Error("Utilise au maximum 12 images par galerie.");
      for (const v of [...hero, ...gallery])
        if (
          !v.startsWith("storage:") &&
          !v.startsWith("/__l5e/assets-v1/") &&
          !v.startsWith("https://")
        )
          throw new Error("Utilise des liens médias valides.");
      const { error } = await supabase
        .from("site_settings")
        .update({
          ...mediaValues,
          boutique_url: boutique,
          whatsapp_number: wa,
          hero_images: hero,
          gallery_images: gallery,
        })
        .eq("id", 1);
      if (error) throw error;
      await refresh();
      setMessage("Contenus enregistrés.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file: File) => {
    if (!data.data) return;
    setBusy(true);
    setMessage("");
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error("Le fichier doit faire moins de 25 Mo.");
      const path = `${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() ?? "jpg"}`;
      const { error } = await supabase.storage
        .from("clean-media")
        .upload(path, file, { contentType: file.type });
      if (error) throw error;
      const ref = `storage:${path}`;
      const settings = data.data.settings;
      const update: Database["public"]["Tables"]["site_settings"]["Update"] =
        mediaTarget === "hero_images" || mediaTarget === "gallery_images"
          ? {
              [mediaTarget]: [
                ...(Array.isArray(settings[mediaTarget]) ? settings[mediaTarget] : []),
                ref,
              ],
            }
          : { [mediaTarget]: ref };
      const { error: saveError } = await supabase.from("site_settings").update(update).eq("id", 1);
      if (saveError) throw saveError;
      await refresh();
      setMessage("Fichier importé et enregistré.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Import impossible.");
    } finally {
      setBusy(false);
    }
  };
  const changeStatus = async (o: Order, value: string) => {
    const current = o.stage ?? "devis";
    const stage =
      value === "reçue"
        ? "collectee"
        : value === "en cours"
          ? current === "devis"
            ? "collectee"
            : "nettoyage"
          : current === "nettoyage"
            ? "prete"
            : "remise";
    const now = new Date();
    const deadlines = {
      collection_due: new Date(now.getTime() + 86400000).toISOString(),
      cleaning_due: new Date(now.getTime() + 2 * 86400000).toISOString(),
      ready_due: new Date(now.getTime() + 3 * 86400000).toISOString(),
    };
    const { error } = await supabase
      .from("orders")
      .update({ stage, ...(current === "devis" ? deadlines : {}) })
      .eq("id", o.id);
    if (error) setMessage("Vous devez avancer les étapes dans l’ordre.");
    else {
      await refresh();
      setMessage(`Commande n° ${o.id} mise à jour.`);
    }
  };
  if (!codeUnlocked)
    return (
      <div className="admin-page wrap">
        <header className="admin-header">
          <Link to="/">
            <ArrowLeft size={16} /> Retour au site
          </Link>
          <img className="brand-logo" src="/images/logo-face-clean-1080.png" alt="Face Clean" />
        </header>
        <section className="admin-card login-card">
          <h1>Accès administrateur</h1>
          <p>Saisissez le code d’accès à quatre chiffres.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (preview) {
                setCodeError("La connexion administrateur est désactivée en mode démo.");
                return;
              }
              try {
                if (await verifyAdminCode({ data: code })) {
                  setCodeUnlocked(true);
                  setCodeError("");
                  setCode("");
                } else setCodeError("Code incorrect ou accès non configuré.");
              } catch {
                setCodeError("Accès indisponible.");
              }
            }}
          >
            <label htmlFor="admin-code">Code à quatre chiffres</label>
            <input
              id="admin-code"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              required
            />
            <button className="button primary">Continuer</button>
            {codeError && (
              <p role="alert" className="error-message">
                {codeError}
              </p>
            )}
          </form>
        </section>
      </div>
    );
  return (
    <div className="admin-page wrap">
      <header className="admin-header">
        <Link to="/">
          <ArrowLeft size={16} /> Retour au site
        </Link>
        <img className="brand-logo" src="/images/logo-face-clean-1080.png" alt="Face Clean" />
        {session && (
          <button
            onClick={async () => {
              await queryClient.cancelQueries();
              queryClient.clear();
              await supabase.auth.signOut();
              setCursor(null);
              setHistory([]);
            }}
          >
            <LogOut size={16} /> Déconnexion
          </button>
        )}
      </header>
      <h1>ESPACE ADMIN.</h1>
      <p className="admin-subtitle">Les paires, les commandes, le reste. Tout est ici.</p>
      {!loaded ? (
        <p>Chargement…</p>
      ) : !session ? (
        <div className="admin-card login-card">
          <h2>Connexion</h2>
          <p>L’accès est réservé au compte administrateur Face Clean.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setMessage("");
              const f = new FormData(e.currentTarget);
              const { error } = await supabase.auth.signInWithPassword({
                email: String(f.get("email")),
                password: String(f.get("password")),
              });
              if (error)
                setMessage("Connexion impossible. Vérifie ton e-mail et ton mot de passe.");
              setBusy(false);
            }}
          >
            <label htmlFor="email">Adresse e-mail</label>
            <input
              id="email"
              name="email"
              type="email"
              defaultValue="facebusiness.sn@gmail.com"
              required
              autoComplete="username"
            />
            <label htmlFor="password">Mot de passe</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
            <button className="button primary" disabled={busy}>
              Se connecter <ArrowUpRight size={18} />
            </button>
          </form>
        </div>
      ) : role.isPending ? (
        <p>Vérification de l’accès…</p>
      ) : !admin ? (
        <div className="admin-card">
          <h2>Accès réservé</h2>
          <p>Ce compte n’a pas de droits administrateur. Les commandes restent privées.</p>
        </div>
      ) : (
        <>
          <nav className="admin-tabs" aria-label="Gestion">
            <button
              className={tab === "commandes" ? "selected" : ""}
              onClick={() => navigate({ to: ".", search: { onglet: "commandes" } })}
            >
              Commandes
            </button>
            <button
              className={tab === "tarifs" ? "selected" : ""}
              onClick={() => navigate({ to: ".", search: { onglet: "tarifs" } })}
            >
              Tarifs
            </button>
            <button
              className={tab === "contenus" ? "selected" : ""}
              onClick={() => navigate({ to: ".", search: { onglet: "contenus" } })}
            >
              Contenus & médias
            </button>
          </nav>
          {data.isPending ? (
            <p>Chargement des données…</p>
          ) : data.isError ? (
            <p role="alert">{data.error.message}</p>
          ) : (
            data.data && (
              <>
                {tab === "commandes" && (
                  <div className="admin-card">
                    <h2>Commandes & factures</h2>
                    {data.data.orders.length === 0 ? (
                      <p>Aucune commande pour le moment.</p>
                    ) : (
                      <div className="orders-list">
                        {data.data.orders.slice(0, 20).map((o) => (
                          <article key={o.id} className="order-item">
                            <div className="order-top">
                              <strong>
                                N° {o.id} · {o.customer_name}
                              </strong>
                              <span>{new Date(o.created_at).toLocaleDateString("fr-FR")}</span>
                            </div>
                            <p>
                              {o.plan_name} · {o.pairs} paire(s) ·{" "}
                              {priceRange(o.min_total, o.max_total)}
                            </p>
                            <p>
                              {o.phone} · {o.address}
                            </p>
                            {o.model && <p>Marque / modèle : {o.model}</p>}
                            {o.note && <p>Note : {o.note}</p>}
                            <div className="order-actions">
                              <Select value={o.status} onValueChange={(v) => changeStatus(o, v)}>
                                <SelectTrigger aria-label={`Statut de la commande ${o.id}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {["reçue", "en cours", "terminée"].map((s) => (
                                    <SelectItem value={s} key={s}>
                                      {s}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <button
                                className="button outline"
                                onClick={async () => {
                                  setMessage("");
                                  try {
                                    let logo = data.data.settings.logo_url;
                                    if (logo.startsWith("storage:")) {
                                      const r = await supabase.storage
                                        .from("clean-media")
                                        .createSignedUrl(logo.slice(8), 60);
                                      logo = r.data?.signedUrl ?? "";
                                    }
                                    downloadInvoice(await invoiceBlob(o, logo), o.id);
                                  } catch {
                                    setMessage("Le PDF n’a pas pu être préparé. Réessaie.");
                                  }
                                }}
                              >
                                <FileText size={16} /> Facture PDF
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    <div className="pagination">
                      <button
                        disabled={!history.length}
                        onClick={() => {
                          const copy = [...history];
                          setCursor(copy.pop() ?? null);
                          setHistory(copy);
                        }}
                      >
                        Plus récentes
                      </button>
                      <button
                        disabled={data.data.orders.length <= 20}
                        onClick={() => {
                          setHistory([...history, cursor]);
                          setCursor(data.data.orders[19]?.id ?? null);
                        }}
                      >
                        Plus anciennes
                      </button>
                    </div>
                  </div>
                )}
                {tab === "tarifs" && (
                  <div className="admin-prices">
                    {data.data.plans.map((p) => (
                      <form
                        className="admin-card"
                        key={`${p.id}-${p.min_price}-${p.max_price}`}
                        onSubmit={(e) => {
                          e.preventDefault();
                          savePlan(p, new FormData(e.currentTarget));
                        }}
                      >
                        <h3>{p.name}</h3>
                        <label>
                          Prix minimum (FCFA)
                          <input
                            name="min"
                            type="number"
                            min="0"
                            required
                            defaultValue={p.min_price}
                          />
                        </label>
                        <label>
                          Prix maximum (FCFA)
                          <input
                            name="max"
                            type="number"
                            min="0"
                            required
                            defaultValue={p.max_price}
                          />
                        </label>
                        <button className="button primary" disabled={busy}>
                          Enregistrer
                        </button>
                      </form>
                    ))}
                  </div>
                )}
                {tab === "contenus" && (
                  <div className="admin-content-grid">
                    <div className="admin-card">
                      <h2>Importer un média</h2>
                      <p>
                        Images et vidéos privées, affichées uniquement lorsqu’elles sont ajoutées au
                        site. Maximum 25 Mo.
                      </p>
                      <label>Emplacement</label>
                      <Select value={mediaTarget} onValueChange={setMediaTarget}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[
                            { id: "hero_images", name: "Carrousel accueil" },
                            { id: "hero_video", name: "Vidéo accueil" },
                            { id: "before_image", name: "Photo avant" },
                            { id: "after_image", name: "Photo après" },
                            { id: "gallery_images", name: "Galerie nettoyage" },
                            { id: "logo_url", name: "Logo officiel" },
                          ].map((t) => (
                            <SelectItem value={t.id} key={t.id}>
                              {t.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <label className="upload-control">
                        <Upload size={20} /> Choisir un fichier
                        <input
                          type="file"
                          accept={
                            mediaTarget === "hero_video"
                              ? "video/mp4,video/webm"
                              : "image/jpeg,image/png,image/webp"
                          }
                          disabled={busy}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) upload(file);
                          }}
                        />
                      </label>
                      <p>
                        Pour le comparateur, importe deux vues cadrées de la même paire. Les photos
                        fournies servent de contenu de départ.
                      </p>
                    </div>
                    <form
                      className="admin-card"
                      key={JSON.stringify(data.data.settings)}
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveSettings(new FormData(e.currentTarget));
                      }}
                    >
                      <h2>Contenus du site</h2>
                      {[
                        { key: "boutique_url", label: "Lien de FACE Boutique" },
                        { key: "whatsapp_number", label: "WhatsApp complet (221 + 9 chiffres)" },
                        { key: "logo_url", label: "Logo" },
                        { key: "hero_video", label: "Vidéo accueil (vide = carrousel)" },
                        { key: "before_image", label: "Photo avant" },
                        { key: "after_image", label: "Photo après" },
                      ].map(({ key, label }) => (
                        <label key={key}>
                          {label}
                          <input
                            name={key}
                            defaultValue={String(data.data.settings[key as keyof Settings] ?? "")}
                          />
                        </label>
                      ))}
                      {(["hero_images", "gallery_images"] as const).map((key) => (
                        <label key={key}>
                          {key === "hero_images" ? "Photos accueil" : "Galerie nettoyage"} — un lien
                          par ligne
                          <textarea
                            name={key}
                            rows={4}
                            defaultValue={
                              Array.isArray(data.data.settings[key])
                                ? data.data.settings[key].join("\n")
                                : ""
                            }
                          />
                        </label>
                      ))}
                      <p>
                        Efface un lien pour retirer une image de l’affichage. Les anciens fichiers
                        sont conservés.
                      </p>
                      <button className="button primary" disabled={busy}>
                        Enregistrer les contenus
                      </button>
                    </form>
                  </div>
                )}
              </>
            )
          )}
        </>
      )}
      {message && (
        <p role="status" className="admin-message">
          {message}
        </p>
      )}
    </div>
  );
}
