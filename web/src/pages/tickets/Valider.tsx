import { useState } from "react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import Scanner from "./Scanner";
import { errMsg } from "./shared";

type Info = { name: string; department: string | null; balance: number; has_pin: boolean; locked: boolean };

/** Restaurant partenaire : scanner la carte, choisir le nombre de tickets, l'agent tape son PIN. */
export default function Valider() {
  const { me } = useAuth();
  const [step, setStep] = useState<"scan" | "confirm" | "done">("scan");
  const [token, setToken] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [qty, setQty] = useState(1);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => { setStep("scan"); setToken(""); setInfo(null); setQty(1); setPin(""); setError(""); setDone(null); };
  const scanned = async (code: string) => {
    setError("");
    try { setInfo(await api<Info>("/tickets/scan", { body: { token: code } })); setToken(code); setStep("confirm"); }
    catch (e) { setError(errMsg(e)); setStep("scan"); }
  };
  const press = (k: string) => setPin((p) => (k === "⌫" ? p.slice(0, -1) : p.length < 4 ? p + k : p));
  const submit = async () => {
    setError(""); setBusy(true);
    try { setDone(await api("/tickets/meals", { body: { token, quantity: qty, pin } })); setStep("done"); }
    catch (e) { setError(errMsg(e)); setPin(""); }
    finally { setBusy(false); }
  };

  return (
    <div className="validate">
      <div><div className="lab">{me?.user.partner?.name}</div><h1 style={{ marginTop: 2 }}>Valider un repas</h1></div>
      {error && <p className="error" role="alert">{error}</p>}
      {step === "scan" && (
        <div className="card stack" style={{ alignItems: "center", textAlign: "center" }}>
          <Scanner key={error} onCode={scanned} />
          <p className="lab" style={{ margin: 0 }}>Placez le QR code de la carte de l'agent dans le cadre.</p>
        </div>
      )}
      {step === "confirm" && info && (
        <div className="card stack" style={{ gap: 18 }}>
          <div className="row"><div><h2>{info.name}</h2><span className="lab">{info.department ?? ""}</span></div><span className="tag">{info.balance} ticket(s)</span></div>
          {info.locked ? <p className="error">PIN bloqué temporairement après trop d'essais. Réessayez dans 15 minutes.</p> : !info.has_pin ? <p className="error">Aucun PIN défini : l'agent doit contacter son gestionnaire.</p> : info.balance < 1 ? <p className="error">Solde épuisé.</p> : (
            <>
              <div className="row" style={{ justifyContent: "center", gap: 18 }}>
                <button type="button" className="btn" aria-label="Moins" onClick={() => setQty(Math.max(1, qty - 1))} style={{ width: 52 }}>−</button>
                <div style={{ textAlign: "center" }}><div className="num" style={{ marginTop: 0, fontSize: 40 }}>{qty}</div><span className="lab">ticket(s)</span></div>
                <button type="button" className="btn" aria-label="Plus" onClick={() => setQty(Math.min(info.balance, 10, qty + 1))} style={{ width: 52 }}>+</button>
              </div>
              <div style={{ textAlign: "center" }}>
                <div className="lab">L'agent saisit son code PIN</div>
                <div className="pin-dots" aria-label={`${pin.length} chiffre(s) saisi(s)`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < pin.length ? "on" : ""} />)}</div>
                <div className="pinpad">{["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k, i) => k ? <button type="button" key={i} onClick={() => press(k)} aria-label={k === "⌫" ? "Effacer" : k}>{k}</button> : <span key={i} />)}</div>
              </div>
              <button className="cta" disabled={pin.length < 4 || busy} onClick={submit}>{busy ? "Validation…" : `Valider ${qty} ticket(s)`}</button>
            </>
          )}
          <button type="button" className="link-btn" onClick={reset}>← Annuler</button>
        </div>
      )}
      {step === "done" && done && (
        <div className="card stack" style={{ alignItems: "center", textAlign: "center", gap: 10 }}>
          <div className="done-ico" aria-hidden="true">✓</div>
          <h2>Repas validé</h2>
          <p style={{ margin: 0 }}><strong>{done.agent}</strong> · {-done.meal.quantity} ticket(s)</p>
          <p className="lab" style={{ margin: 0 }}>Nouveau solde : {done.balance} ticket(s)</p>
          <button className="cta" onClick={reset} style={{ marginTop: 10 }}>Repas suivant</button>
        </div>
      )}
    </div>
  );
}
