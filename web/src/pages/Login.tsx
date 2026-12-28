import { useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import { useAuth, type Me } from "../auth";
import { initials } from "../components/Layout";

const TICKET_POINTS = [
  "Des tickets envoyés à tout le personnel en un clic chaque mois",
  "Utilisables chez tous vos restaurants partenaires, validés par PIN",
  "Un relevé par restaurant en fin de mois, chaque repas tracé",
];
const POINTS = [
  "Une vente ou une dépense saisie en moins de 30 secondes",
  "Rentabilité par activité : déjeuner, petit-déjeuner, dégué, traiteur",
  "Chaque opération tracée dans un journal d'audit",
];
const Check = ({ size = 16 }: { size?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>;

export default function Login() {
  const { setMe, app } = useAuth();
  const tickets = app?.mode === "TICKETS";
  const [step, setStep] = useState<"password" | "mfa">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (step === "password") {
        const r = await api<Me | { mfa_required: true }>("/login", { body: { email, password } });
        if ("mfa_required" in r) { setStep("mfa"); setTimeout(() => boxes.current[0]?.focus(), 0); }
        else setMe(r);
      } else {
        setMe(await api<Me>("/login/mfa", { body: { code: digits.join("") } }));
      }
    } catch (err) {
      const f = err instanceof ApiError ? err.fields : undefined;
      setError(f ? Object.values(f)[0][0] : (err as Error).message);
      if (step === "mfa") { setDigits(["", "", "", "", "", ""]); boxes.current[0]?.focus(); }
    } finally {
      setBusy(false);
      setPassword("");
    }
  };

  // Saisie du code : un chiffre par case, passage automatique, collage du code entier accepté.
  const type = (i: number, v: string) => {
    const nums = v.replace(/\D/g, "");
    const next = [...digits];
    if (nums.length > 1) {
      nums.slice(0, 6 - i).split("").forEach((c, j) => (next[i + j] = c));
      setDigits(next);
      boxes.current[Math.min(5, i + nums.length)]?.focus();
      return;
    }
    next[i] = nums;
    setDigits(next);
    if (nums && i < 5) boxes.current[i + 1]?.focus();
  };

  return (
    <div className="login">
      <aside className="login-hero">
        <div className="brand-row"><div className="logo" aria-hidden="true">{initials(app?.name ?? "MR")}</div><b>{app?.name}</b></div>
        <div style={{ margin: "auto 0" }}>
          {tickets ? <h1>Les repas de votre personnel,<br /><span>sans papier.</span></h1> : <h1>Votre marge réelle,<br /><span>chaque jour.</span></h1>}
          <p>{tickets ? "Tickets restaurant, restaurants partenaires et relevés mensuels dans un seul outil, sur ordinateur et téléphone." : "Ventes, dépenses, traiteur et charges fixes réunis dans un seul outil, sur ordinateur, tablette et téléphone."}</p>
          <ul>{(tickets ? TICKET_POINTS : POINTS).map((t) => <li key={t}><span className="tick"><Check /></span>{t}</li>)}</ul>
        </div>
        <small>{window.location.host} · Connexion chiffrée HTTPS</small>
      </aside>

      <div className="login-side">
        <form onSubmit={submit} className="login-card">
          {step === "password" ? (
            <>
              <h2>Connexion</h2>
              <p className="sub">Accédez à votre espace de gestion.</p>
              {error && <p className="error" role="alert">{error}</p>}
              <div className="stack" style={{ gap: 18 }}>
                <label>Adresse e-mail<input className="in" type="email" autoComplete="username" required placeholder="vous@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
                <label>Mot de passe<input className="in" type="password" autoComplete="current-password" required placeholder="12 caractères minimum" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
                <button className="cta" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
              </div>
              <div className="note">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--vert)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", marginTop: 1 }}><path d="M6 11h12v9H6zM8 11V8a4 4 0 018 0v3" /></svg>
                Double authentification pour les rôles Propriétaire, Gérant et Comptable. Compte bloqué temporairement après 5 tentatives échouées.
              </div>
            </>
          ) : (
            <>
              <h2>Vérification en deux étapes</h2>
              <p className="sub">Saisissez le code à 6 chiffres de votre application d'authentification.</p>
              {error && <p className="error" role="alert">{error}</p>}
              <label htmlFor="c0">Code de vérification</label>
              <div className="otp">
                {digits.map((v, i) => (
                  <input key={i} id={`c${i}`} ref={(el) => { boxes.current[i] = el; }} className="in" inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} aria-label={`Chiffre ${i + 1}`} value={v}
                    onChange={(e) => type(i, e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Backspace" && !v && i > 0) boxes.current[i - 1]?.focus(); }} />
                ))}
              </div>
              <button className="cta" style={{ marginTop: 22 }} disabled={busy || digits.join("").length < 6}>{busy ? "Vérification…" : "Valider et entrer"}</button>
              <button type="button" className="link-btn" onClick={() => { setStep("password"); setError(""); setDigits(["", "", "", "", "", ""]); }}>← Retour</button>
            </>
          )}
          {tickets && step === "password" && <a href="/agent" className="link-btn" style={{ textAlign: "center", textDecoration: "none" }}>Je suis agent : mon espace tickets →</a>}
        </form>
      </div>
    </div>
  );
}
