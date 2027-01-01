import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { verifyAdminCode } from "@/lib/clean.functions";
import { preview } from "@/lib/preview";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
export function AdminAccess({ onLogin }: { onLogin: (s: Session) => void }) {
  const [login, setLogin] = useState(false);
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function unlock(pin: string) {
    if (lock.current || pin.length !== 4) return;
    if (preview) {
      setError("Accès désactivé en mode démo.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (await verifyAdminCode({ data: pin })) setLogin(true);
      else setError("Code incorrect. Réessaie.");
    } catch {
      setError("Vérification indisponible. Réessaie.");
    } finally {
      setCode("");
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <main className="fc-access">
      <section className="fc-panel">
        <div className="fc-shot">
          <img src="/images/soin-7709.jpg" alt="" />
          <div>
            {login ? "02 / 02" : "01 / 02"} <span>FACE CLEAN · DAKAR</span>
          </div>
        </div>
        <div className="fc-form">
          <img className="fc-mark" src="/images/logo-face-clean-1080.png" alt="Face Clean" />
          {!login ? (
            <form
              key="pin"
              onSubmit={(e) => {
                e.preventDefault();
                void unlock(code);
              }}
            >
              <h1 className="fc-404" aria-label="404">
                4<b>0</b>4
              </h1>
              <label htmlFor="admin-code">
                <LockKeyhole size={16} /> Code d’accès à quatre chiffres
              </label>
              <div className="fc-pin">
                {[0, 1, 2, 3].map((n) => (
                  <span aria-hidden key={n} data-active={n === code.length}>
                    {code[n] ? "●" : ""}
                  </span>
                ))}
                <input
                  id="admin-code"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                  pattern="[0-9]{4}"
                  required
                  readOnly={busy}
                  value={code}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "").slice(0, 4);
                    setCode(v);
                    setError("");
                    if (v.length === 4) void unlock(v);
                  }}
                />
              </div>
              <button disabled={busy || code.length !== 4} className="button primary">
                {busy ? "Vérification…" : "Continuer"}
                <ArrowRight size={20} />
              </button>
            </form>
          ) : (
            <form
              key="login"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const f = new FormData(e.currentTarget);
                setBusy(true);
                setError("");
                try {
                  const { data, error } = await supabase.auth.signInWithPassword({
                    email: String(f.get("email")).trim(),
                    password: String(f.get("password")),
                  });
                  if (error || !data.session)
                    setError("Vérifie ton adresse e-mail et ton mot de passe.");
                  else onLogin(data.session);
                } catch {
                  setError("Connexion indisponible. Réessaie.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <h1>Connexion</h1>
              <label htmlFor="email">Adresse e-mail</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="username"
                placeholder="nom@exemple.com"
              />
              <label htmlFor="password">Mot de passe</label>
              <div className="fc-password">
                <input
                  id="password"
                  name="password"
                  type={show ? "text" : "password"}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              <button disabled={busy} className="button primary">
                {busy ? "Connexion…" : "Se connecter"}
                <ArrowRight size={20} />
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
          <Link to="/">
            <ArrowLeft size={16} />
            Retour au site
          </Link>
        </div>
      </section>
    </main>
  );
}
