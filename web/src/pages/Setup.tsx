import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api";

type Mode = "RESTAURANT" | "TICKETS";
const MODES: [Mode, string, string, string][] = [
  ["RESTAURANT", "🍽️", "Gérer mon restaurant", "Ventes, commandes, clients, dépenses, traiteur et menus du jour."],
  ["TICKETS", "🎟️", "Gérer les tickets restaurant de mon entreprise", "Envoyer des tickets au personnel, suivre les repas chez nos restaurants partenaires et les régler en fin de mois."],
];

/** Assistant de première utilisation : le mode choisi est définitif pour cette installation. */
export default function Setup() {
  const [step, setStep] = useState(1);
  const [f, setF] = useState<Record<string, any>>({ mode: "", leftover: "EXPIRE", transfer_allowed: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((o) => ({ ...o, [k]: v }));
  const tickets = f.mode === "TICKETS";
  const last = tickets ? 4 : 3;
  const titles = ["Votre usage", "Votre structure", ...(tickets ? ["Règles des tickets"] : []), "Compte propriétaire"];

  const next = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (step < last) return setStep(step + 1);
    setBusy(true);
    try {
      await api("/setup", { body: { ...f, ticket_value: Number(f.ticket_value), monthly_allocation: Number(f.monthly_allocation) } });
      window.location.assign("/");
    } catch (err) {
      const fl = err instanceof ApiError ? err.fields : undefined;
      setError(fl ? Object.values(fl)[0][0] : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const field = (k: string, label: string, props: Record<string, any> = {}) => (
    <label>{label}<input className="in" required value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)} {...props} /></label>
  );
  const ownerStep = step === last;

  return (
    <div className="login-side" style={{ minHeight: "100vh" }}>
      <form onSubmit={next} className="login-card" style={{ maxWidth: 560 }}>
        <div className="lab">Première utilisation · étape {step} sur {last}</div>
        <h2 style={{ marginTop: 4 }}>{titles[step - 1]}</h2>
        <div className="steps" aria-hidden="true">{titles.map((_, i) => <i key={i} className={i < step ? "on" : ""} />)}</div>
        {error && <p className="error" role="alert" style={{ margin: "0 0 18px" }}>{error}</p>}

        {step === 1 && (
          <div className="stack" style={{ gap: 14 }}>
            {field("setup_token", "Jeton d'installation", { placeholder: "XXXX-XXXX-XXXX", autoComplete: "off" })}
            <p className="lab" style={{ margin: "-6px 0 4px" }}>Affiché sur le serveur par la commande <code>php artisan app:setup-token</code>.</p>
            <div role="radiogroup" aria-label="Usage de l'application" className="stack" style={{ gap: 10 }}>
              {MODES.map(([m, icon, title, text]) => (
                <button type="button" key={m} role="radio" aria-checked={f.mode === m} className="mode-card" onClick={() => set("mode", m)}>
                  <span className="mode-ico" aria-hidden="true">{icon}</span>
                  <span><b>{title}</b><br /><span className="lab">{text}</span></span>
                </button>
              ))}
            </div>
            <p className="note" style={{ marginTop: 4 }}>Ce choix est définitif pour cette installation.</p>
          </div>
        )}
        {step === 2 && (
          <div className="stack" style={{ gap: 16 }}>
            {field("org_name", tickets ? "Nom de l'entreprise" : "Nom du restaurant", { maxLength: 120 })}
            {field("city", "Ville", { required: false })}
            {field("phone", "Téléphone", { required: false, type: "tel" })}
          </div>
        )}
        {tickets && step === 3 && (
          <div className="stack" style={{ gap: 16 }}>
            {field("ticket_value", "Valeur d'un ticket (FCFA)", { type: "number", min: 100, step: 50, inputMode: "numeric" })}
            {field("monthly_allocation", "Tickets par agent et par mois", { type: "number", min: 1, max: 100, inputMode: "numeric" })}
            <label>Tickets non utilisés en fin de mois
              <select className="in" value={f.leftover} onChange={(e) => set("leftover", e.target.value)}>
                <option value="EXPIRE">Ils expirent</option><option value="REPORT">Ils sont reportés sur le mois suivant</option>
              </select>
            </label>
            <label style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={f.transfer_allowed} onChange={(e) => set("transfer_allowed", e.target.checked)} />
              Autoriser les agents à céder des tickets à un collègue
            </label>
            <p className="note">Les repas pris chez les restaurants partenaires sont réglés après la fin du mois, sur relevé.</p>
          </div>
        )}
        {ownerStep && (
          <div className="stack" style={{ gap: 16 }}>
            {field("owner_name", "Votre nom", { autoComplete: "name" })}
            {field("owner_email", "Adresse e-mail", { type: "email", autoComplete: "username" })}
            {field("owner_password", "Mot de passe (12 caractères, majuscule, minuscule, chiffre)", { type: "password", autoComplete: "new-password", minLength: 12 })}
            {field("owner_password_confirmation", "Confirmer le mot de passe", { type: "password", autoComplete: "new-password", minLength: 12 })}
            <p className="note">Vous activerez ensuite la double authentification avec votre téléphone.</p>
          </div>
        )}

        <button className="cta" style={{ marginTop: 22 }} disabled={busy || (step === 1 && !f.mode)}>{ownerStep ? (busy ? "Configuration…" : "Terminer la configuration") : "Continuer"}</button>
        {step > 1 && <button type="button" className="link-btn" onClick={() => setStep(step - 1)}>← Retour</button>}
      </form>
    </div>
  );
}
