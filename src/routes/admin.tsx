import { manageQuoteMail } from "@/lib/mail.functions";
import { AdminAccess } from "@/components/AdminAccess";
import { notifySave } from "@/lib/live";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { ArrowLeft, Upload, LogOut, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { defaultPhotos, priceRange, type Plan, type Settings, type Order } from "@/lib/clean";
import { invoiceBlob, downloadInvoice } from "@/lib/invoice";
const stages = ["devis", "collectee", "nettoyage", "prete", "remise"];
const stageNames = ["Devis", "Paire récupérée", "En nettoyage", "Prête", "Remise"];
const actions = [
  "Confirmer la collecte",
  "Démarrer le nettoyage",
  "Marquer prête",
  "Confirmer la remise",
];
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
function Thumbnail({ src }: { src: string }) {
  const photo = useQuery({
    queryKey: ["admin-photo", src],
    staleTime: 300000,
    queryFn: async () => {
      if (!src.startsWith("storage:")) return src;
      const { data } = await supabase.storage
        .from("clean-media")
        .createSignedUrl(src.slice(8), 600);
      return data?.signedUrl ?? null;
    },
  });
  return photo.data ? <img src={photo.data} alt="" /> : <small>Aperçu…</small>;
}
function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [mediaTarget, setMediaTarget] = useState("hero_images");
  const [slot, setSlot] = useState(-1);
  const [dirty, setDirty] = useState(false);
  const queryClient = useQueryClient();
  const navigate = Route.useNavigate();
  const { onglet } = Route.useSearch();
  const tab = ["commandes", "tarifs", "contenus"].includes(onglet ?? "") ? onglet : "commandes";
  useEffect(() => {
    setDirty(false);
    setSlot(-1);
    setEditId(null);
    setMessage("");
  }, [tab]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [history, setHistory] = useState<Array<number | null>>([]);
  useEffect(() => {
    if (!session) return;
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!s || s.user.id !== session.user.id) setSession(null);
    });
    return () => data.subscription.unsubscribe();
  }, [session]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 5500);
    return () => clearTimeout(timer);
  }, [message]);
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
  const admin = !!session && role.data === true;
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
  const ids = data.data?.orders.slice(0, 20).map((order) => order.id) ?? [];
  const mail = useQuery({
    queryKey: ["admin-mail", session?.user.id, ids],
    enabled: admin && tab === "commandes" && !!data.data,
    retry: 1,
    queryFn: () => manageQuoteMail({ data: { action: "status", ids } }),
  });
  async function sendMail(id: number) {
    setBusy(true);
    setMessage("");
    try {
      const { result } = await manageQuoteMail({ data: { action: "send", id } });
      setMessage(
        result === "accepted"
          ? "E-mail accepté par Resend."
          : result === "off"
            ? "Clé Resend manquante."
            : result === "rejected"
              ? "Envoi refusé. Vérifie la clé et l’expéditeur dans Resend."
              : "Envoi non confirmé. Vérifie Resend avant de réessayer.",
      );
      await mail.refetch();
    } catch {
      setMessage("Envoi non confirmé. Vérifie Resend avant de réessayer.");
    } finally {
      setBusy(false);
    }
  }
  const photos =
    mediaTarget === "hero_images" || mediaTarget === "gallery_images"
      ? data.data?.settings[mediaTarget]
      : null;
  const slots =
    mediaTarget === "hero_images" || mediaTarget === "gallery_images"
      ? Array.isArray(photos) && photos.length
        ? photos.filter((x): x is string => typeof x === "string")
        : defaultPhotos[mediaTarget]
      : [];
  const refresh = async () => {
    notifySave();
    await queryClient.invalidateQueries({ queryKey: ["admin-data"] });
    await queryClient.invalidateQueries({ queryKey: ["site"] });
  };
  const savePlan = async (p: Plan, f: FormData) => {
    setBusy(true);
    setMessage("");
    try {
      const price = Number(f.get("price"));
      if (!Number.isInteger(price) || price < 0 || price > 21474836)
        throw new Error("Montant invalide.");
      const { error } = await supabase
        .from("plans")
        .update({ min_price: price, max_price: price })
        .eq("id", p.id)
        .select("id")
        .single();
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
          !v.startsWith("/images/") &&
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
          !v.startsWith("/images/") &&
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
        .eq("id", 1)
        .select("id")
        .single();
      if (error) throw error;
      await refresh();
      setDirty(false);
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
      if (slot < 0 && slots.length >= 12) throw new Error("La galerie contient déjà 12 images.");
      const path = `${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() ?? "jpg"}`;
      const { error } = await supabase.storage
        .from("clean-media")
        .upload(path, file, { contentType: file.type });
      if (error) throw error;
      const ref = `storage:${path}`;
      const update: Database["public"]["Tables"]["site_settings"]["Update"] =
        mediaTarget === "hero_images" || mediaTarget === "gallery_images"
          ? {
              [mediaTarget]:
                slot < 0 ? [...slots, ref] : slots.map((img, i) => (i === slot ? ref : img)),
            }
          : { [mediaTarget]: ref };
      const { error: saveError } = await supabase
        .from("site_settings")
        .update(update)
        .eq("id", 1)
        .select("id")
        .single();
      if (saveError) throw saveError;
      await refresh();
      setMessage("Fichier importé et enregistré.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Import impossible.");
    } finally {
      setBusy(false);
    }
  };
  const updateOrder = async (
    o: Order,
    changes: Database["public"]["Tables"]["orders"]["Update"],
  ) => {
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase
        .from("orders")
        .update(changes)
        .eq("id", o.id)
        .eq("stage", o.stage)
        .eq("max_total", o.max_total)
        .select("id")
        .single();
      if (error) throw error;
      setEditId(null);
      await refresh();
      setMessage("Commande n° " + o.id + " enregistrée.");
    } catch {
      setMessage("Modification impossible. Actualise la commande et réessaie.");
    } finally {
      setBusy(false);
    }
  };
  const advance = (o: Order) => {
    const stage = stages[stages.indexOf(o.stage) + 1];
    if (!stage) return;
    const due = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
    return updateOrder(o, {
      stage,
      ...(o.stage === "devis"
        ? { collection_due: due(1), cleaning_due: due(2), ready_due: due(3) }
        : {}),
    });
  };
  if (!session) return <AdminAccess onLogin={setSession} />;
  return (
    <main className="admin-page wrap">
      <header className="admin-header">
        <Link to="/">
          <ArrowLeft size={16} />
          Voir le site
        </Link>
        <img className="brand-logo" src="/images/logo-face-clean-1080.png" alt="Face Clean" />
        <button
          onClick={async () => {
            setSession(null);
            setDirty(false);
            setSlot(-1);
            setMessage("");
            setEditId(null);
            setCursor(null);
            setHistory([]);
            queryClient.removeQueries({ queryKey: ["admin-data"] });
            queryClient.removeQueries({ queryKey: ["admin-role"] });
            await supabase.auth.signOut({ scope: "local" });
          }}
        >
          <LogOut size={16} />
          Déconnexion
        </button>
      </header>
      <h1>ESPACE ADMIN.</h1>
      <p className="admin-subtitle">Gère les commandes, les prix et les photos de Face Clean.</p>
      {role.isPending ? (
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
              Contenus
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
                    <h2>Devis et commandes</h2>
                    <aside className="fc-mail">
                      <strong>Notifications par e-mail</strong>
                      <p>facebusiness.sn@gmail.com</p>
                      {mail.isError
                        ? "Suivi indisponible. Actualise la page."
                        : !mail.data
                          ? "Vérification…"
                          : mail.data.mode === "off"
                            ? "Envoi désactivé. Ajoute RESEND_API_KEY dans Vercel puis redéploie."
                            : mail.data.mode === "test"
                              ? "Expéditeur de test. Le compte Resend doit utiliser cette adresse."
                              : "Expéditeur configuré."}
                    </aside>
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
                            {mail.data && (
                              <div className="fc-mail-row">
                                {mail.data.sent.includes(o.id) ? (
                                  <span>E-mail accepté par Resend</span>
                                ) : (
                                  <>
                                    <span>Aucun envoi confirmé</span>
                                    {mail.data.mode !== "off" && (
                                      <button
                                        type="button"
                                        className="button outline"
                                        disabled={busy}
                                        onClick={() => sendMail(o.id)}
                                      >
                                        Envoyer par e-mail
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                            <div className="order-actions">
                              <span className="fc-state">
                                {stageNames[stages.indexOf(o.stage)]}
                              </span>
                              {o.stage === "devis" && (
                                <button
                                  disabled={busy}
                                  className="button outline"
                                  onClick={() => setEditId(editId === o.id ? null : o.id)}
                                >
                                  {editId === o.id ? "Annuler" : "Modifier le devis"}
                                </button>
                              )}
                              {actions[stages.indexOf(o.stage)] && (
                                <button
                                  className="button primary"
                                  disabled={busy || editId === o.id}
                                  onClick={() => advance(o)}
                                >
                                  {actions[stages.indexOf(o.stage)]}
                                </button>
                              )}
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
                            {editId === o.id && o.stage === "devis" && (
                              <form
                                className="fc-edit"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const f = new FormData(e.currentTarget);
                                  const total = Number(f.get("total"));
                                  if (!Number.isInteger(total) || total < 0 || total > 2147483647)
                                    return;
                                  void updateOrder(o, { min_total: total, max_total: total });
                                }}
                              >
                                <label>
                                  Total de ce devis en FCFA
                                  <input
                                    name="total"
                                    type="number"
                                    inputMode="numeric"
                                    min="0"
                                    max="2147483647"
                                    required
                                    defaultValue={o.max_total}
                                  />
                                </label>
                                <button className="button primary" disabled={busy}>
                                  Enregistrer le montant
                                </button>
                              </form>
                            )}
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
                    <p className="fc-help">
                      Un seul tarif par forfait. Les nouveaux prix apparaissent sur le site et dans
                      les prochains devis. Pour corriger un devis existant, ouvre Commandes.
                    </p>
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
                          {["mensuel", "reparations"].includes(p.id)
                            ? "Prix par mois"
                            : "Prix par paire"}{" "}
                          (FCFA)
                          <input
                            name="price"
                            type="number"
                            inputMode="numeric"
                            min="0"
                            max="21474836"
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
                      <label htmlFor="media-target">Emplacement</label>
                      <select
                        id="media-target"
                        disabled={busy}
                        value={mediaTarget}
                        onChange={(e) => {
                          setMediaTarget(e.currentTarget.value);
                          setSlot(-1);
                        }}
                      >
                        {[
                          { id: "hero_images", name: "Carrousel accueil" },
                          { id: "hero_video", name: "Vidéo accueil" },
                          { id: "before_image", name: "Photo avant" },
                          { id: "after_image", name: "Photo après" },
                          { id: "gallery_images", name: "Galerie nettoyage" },
                          { id: "logo_url", name: "Logo officiel" },
                        ].map((t) => (
                          <option value={t.id} key={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      {slots.length > 0 && (
                        <>
                          <p>Touche une photo pour la remplacer ou choisis « Ajouter ».</p>
                          <div className="fc-thumbs">
                            {slots.map((src, i) => (
                              <button
                                key={i}
                                disabled={busy}
                                aria-pressed={slot === i}
                                aria-label={"Remplacer la photo " + (i + 1)}
                                onClick={() => setSlot(i)}
                              >
                                <Thumbnail src={src} />
                                <span>{i + 1}</span>
                              </button>
                            ))}
                            {slots.length < 12 && (
                              <button
                                disabled={busy}
                                aria-pressed={slot === -1}
                                onClick={() => setSlot(-1)}
                              >
                                + Ajouter
                              </button>
                            )}
                          </div>
                        </>
                      )}
                      {dirty && <p>Enregistre les contenus avant d’importer.</p>}
                      <label className="upload-control">
                        <Upload size={20} />{" "}
                        {slot < 0 ? "Importer et publier" : "Remplacer la photo " + (slot + 1)}
                        <input
                          type="file"
                          accept={
                            mediaTarget === "hero_video"
                              ? "video/mp4,video/webm"
                              : "image/jpeg,image/png,image/webp"
                          }
                          disabled={busy || dirty}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) upload(file);
                            e.target.value = "";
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
                      onChange={() => setDirty(true)}
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveSettings(new FormData(e.currentTarget));
                      }}
                    >
                      <h2>Contenus du site</h2>
                      <p>Enregistre tes modifications avant d’importer un autre fichier.</p>
                      <label>
                        Lien de FACE Boutique
                        <input
                          name="boutique_url"
                          type="url"
                          required
                          defaultValue={data.data.settings.boutique_url}
                        />
                      </label>
                      <label>
                        WhatsApp (221 + 9 chiffres)
                        <input
                          type="tel"
                          name="whatsapp_number"
                          defaultValue={data.data.settings.whatsapp_number}
                        />
                      </label>
                      <details className="fc-media">
                        <summary>Liens des médias et ordre des photos</summary>
                        {[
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
                            {key === "hero_images" ? "Photos accueil" : "Galerie nettoyage"} — un
                            lien par ligne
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
                      </details>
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
    </main>
  );
}
