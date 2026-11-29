import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import { useAuth, type Me } from "../auth";

export default function Login() {
  const { setMe } = useAuth();
  const [step, setStep] = useState<"password" | "mfa">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (step === "password") {
        const r = await api<Me | { mfa_required: true }>("/login", { body: { email, password } });
        if ("mfa_required" in r) setStep("mfa");
        else setMe(r);
      } else {
        setMe(await api<Me>("/login/mfa", { body: { code } }));
      }
    } catch (err) {
      const f = err instanceof ApiError ? err.fields : undefined;
      setError(f ? Object.values(f)[0][0] : (err as Error).message);
    } finally {
      setBusy(false);
      setPassword("");
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
      <form onSubmit={submit} className="card stack" style={{ width: "100%", maxWidth: 400, gap: 16 }}>
        <div>
          <p className="lab" style={{ margin: 0 }}>Gestion Restaurant &amp; Cantine</p>
          <h1>{step === "password" ? "Connexion" : "Code de sécurité"}</h1>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {step === "password" ? (
          <>
            <label>E-mail<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>Mot de passe<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          </>
        ) : (
          <label>
            Code à 6 chiffres de votre application d'authentification
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={{ fontSize: 22, letterSpacing: 8, textAlign: "center" }} />
          </label>
        )}
        <button className="btn primary big" disabled={busy}>{step === "password" ? "Se connecter" : "Valider"}</button>
        <p className="lab" style={{ margin: 0, textAlign: "center" }}>Compte bloqué 15 min après 5 essais · connexion chiffrée (HTTPS)</p>
      </form>
    </div>
  );
}
