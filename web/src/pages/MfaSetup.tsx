import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { useAuth, type Me } from "../auth";

/** Obligatoire pour Propriétaire, Gérant et Comptable avant d'accéder à l'application. */
export default function MfaSetup() {
  const { setMe } = useAuth();
  const [setup, setSetup] = useState<{ secret: string; otpauth_url: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api("/mfa/setup", { method: "POST" }).then(setSetup).catch((e) => setError(e.message)); }, []);

  const enable = async () => {
    try { setMe(await api<Me>("/mfa/enable", { body: { code } })); }
    catch (e) { setError(e instanceof ApiError && e.fields ? Object.values(e.fields)[0][0] : (e as Error).message); }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
      <div className="card stack" style={{ maxWidth: 460 }}>
        <h1>Activer la double authentification</h1>
        <p className="lab">Votre rôle exige un code de sécurité. Installez Google Authenticator ou Microsoft Authenticator, puis ajoutez un compte avec la clé ci-dessous.</p>
        {setup && (
          <>
            <code style={{ background: "var(--vert-clair)", padding: 12, borderRadius: 8, wordBreak: "break-all", fontSize: 16 }}>{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
            <a className="btn" href={setup.otpauth_url}>Ouvrir dans l'application (sur ce téléphone)</a>
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <label>Code affiché<input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>
        <button className="btn primary big" onClick={enable} disabled={code.length !== 6}>Activer</button>
      </div>
    </div>
  );
}
