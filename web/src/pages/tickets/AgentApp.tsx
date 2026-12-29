import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api";
import { Qr, dt, errMsg } from "./shared";

type Me = {
  agent: { id: number; name: string; matricule: string; department: string | null }; org: string; qr: string;
  balance: number; reserved: number; available: number; ticket_value: number; transfer_allowed: boolean;
  partners: { id: number; name: string; address: string | null }[];
  orders: { id: number; for_date: string; quantity: number; status: string; partner: { name: string } }[];
  movements: { id: number; type: string; quantity: number; note: string | null; created_at: string; partner: { name: string } | null }[];
};
const TYPE: Record<string, string> = { CREDIT: "Dotation", MEAL: "Repas", CANCEL: "Repas annulé", EXPIRE: "Expiration", TRANSFER_IN: "Reçu", TRANSFER_OUT: "Cédé", CORRECTION: "Correction" };
const STATUS: Record<string, [string, string]> = { PENDING: ["En attente", "warn"], SERVED: ["Servie", ""], CANCELLED: ["Annulée", "neutral"] };
const today = () => new Date().toISOString().slice(0, 10);
const tomorrow = () => new Date(Date.now() + 864e5).toISOString().slice(0, 10);

function PinInput({ name = "pin", label = "Votre code PIN" }: { name?: string; label?: string }) {
  return <label>{label}<input name={name} type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required autoComplete="off" className="pin-in" /></label>;
}

/** Espace agent (mobile) : solde, carte QR, commandes, historique, cession, PIN. */
export default function AgentApp() {
  const [me, setMe] = useState<Me | null>(null);
  const [boot, setBoot] = useState(true);
  const [tab, setTab] = useState<"home" | "order" | "history" | "profile">("home");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [colleague, setColleague] = useState<{ name: string } | null>(null);
  const load = () => api<Me>("/agent/me").then(setMe).catch(() => setMe(null)).finally(() => setBoot(false));
  useEffect(() => { load(); }, []);
  const go = (t: typeof tab) => { setTab(t); setError(""); setMsg(""); };
  const submit = (fn: (fd: Record<string, any>, form: HTMLFormElement) => Promise<void>) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget; setError(""); setMsg(""); setBusy(true);
    try { await fn(Object.fromEntries(new FormData(form)), form); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  if (boot) return <p style={{ padding: 24 }}>Chargement…</p>;
  if (!me) return (
    <div className="agent-app"><div className="agent-login">
      <div className="agent-hero"><div className="lab">Ticket restaurant</div><h1>Mon espace agent</h1><p>Consultez votre solde, présentez votre carte et commandez votre repas.</p></div>
      <form className="card stack" onSubmit={submit(async (fd) => { setMe(await api<Me>("/agent/login", { body: fd })); })}>
        {error && <p className="error" role="alert">{error}</p>}
        <label>Téléphone ou matricule<input name="login" required maxLength={40} autoComplete="username" placeholder="Ex. 77 123 45 67" /></label>
        <PinInput />
        <button className="cta" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
        <a href="/" className="lab" style={{ textAlign: "center" }}>Accès gestionnaire ou restaurant</a>
      </form>
    </div></div>
  );

  const pending = me.orders.filter((o) => o.status === "PENDING");
  return (
    <div className="agent-app">
      <header className="agent-top"><div><div className="lab">{me.org}</div><strong>{me.agent.name}</strong></div><span className="avatar">{me.agent.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span></header>
      <main className="agent-main">
        {error && <p className="error" role="alert">{error}</p>}
        {msg && <p className="tag" role="status" style={{ alignSelf: "flex-start" }}>{msg}</p>}

        {tab === "home" && <>
          <div className="card dark">
            <span className="lab">Tickets disponibles</span>
            <div className="num" style={{ fontSize: 46 }}>{me.available}</div>
            <div className="lab">{me.reserved > 0 ? `${me.reserved} réservé(s) pour une commande · ` : ""}valeur {new Intl.NumberFormat("fr-FR").format(me.ticket_value)} FCFA / ticket</div>
          </div>
          <div className="card qr-card">
            <Qr value={me.qr} size={220} />
            <strong>Présentez ce code au restaurant</strong>
            <span className="lab">puis saisissez votre PIN sur son téléphone</span>
          </div>
          {pending.map((o) => (
            <div key={o.id} className="card row"><div><strong>{o.partner.name}</strong><br /><span className="lab">{o.for_date === today() ? "Aujourd'hui" : "Demain"} · {o.quantity} ticket(s)</span></div>
              <button className="link-btn" style={{ margin: 0 }} onClick={async () => { if (confirm("Annuler cette commande ?")) { await api(`/agent/orders/${o.id}/cancel`, { body: {} }); load(); } }}>Annuler</button></div>
          ))}
        </>}

        {tab === "order" && (
          <form className="card stack" onSubmit={submit(async (fd, form) => { await api("/agent/orders", { body: fd }); form.reset(); setMsg("Commande envoyée au restaurant. Les tickets seront débités au service."); await load(); setTab("home"); })}>
            <h2>Commander un repas</h2>
            <label>Restaurant<select name="partner_id" required>{me.partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <div className="seg-choice">
              <label><input type="radio" name="for_date" value={today()} defaultChecked /> Aujourd'hui</label>
              <label><input type="radio" name="for_date" value={tomorrow()} /> Demain</label>
            </div>
            <label>Nombre de tickets<input name="quantity" type="number" min={1} max={Math.min(5, me.available)} defaultValue={1} required /></label>
            <label>Précision (facultatif)<input name="note" maxLength={200} placeholder="Ex. sans piment, à emporter" /></label>
            <PinInput />
            <button className="cta" disabled={busy || me.available < 1 || !me.partners.length}>{me.available < 1 ? "Solde épuisé" : busy ? "Envoi…" : "Commander"}</button>
          </form>
        )}

        {tab === "history" && (
          <div className="card">
            <h2 style={{ marginBottom: 6 }}>Historique</h2>
            {me.movements.map((m) => (
              <div key={m.id} className="row" style={{ padding: "11px 0", borderTop: "1px solid var(--bordure)" }}>
                <span><strong>{TYPE[m.type]}</strong>{m.partner ? ` · ${m.partner.name}` : ""}<br /><span className="lab">{dt(m.created_at)}{m.note ? ` · ${m.note}` : ""}</span></span>
                <strong style={{ color: m.quantity > 0 ? "var(--vert)" : "var(--texte)" }}>{m.quantity > 0 ? "+" : ""}{m.quantity}</strong>
              </div>
            ))}
            {me.movements.length === 0 && <p className="lab">Aucun mouvement.</p>}
            {me.orders.length > 0 && <><h3 style={{ marginTop: 18 }}>Commandes récentes</h3>{me.orders.map((o) => (
              <div key={o.id} className="row" style={{ padding: "9px 0", borderTop: "1px solid var(--bordure)" }}><span>{o.partner.name}<br /><span className="lab">{new Date(o.for_date + "T12:00").toLocaleDateString("fr-FR")} · {o.quantity} ticket(s)</span></span><span className={`tag ${STATUS[o.status][1]}`}>{STATUS[o.status][0]}</span></div>
            ))}</>}
          </div>
        )}

        {tab === "profile" && <>
          {me.transfer_allowed && (
            <form className="card stack" onSubmit={submit(async (fd, form) => {
              if (!colleague) { setColleague(await api(`/agent/colleague?matricule=${encodeURIComponent(fd.matricule)}`)); return; }
              await api("/agent/transfer", { body: fd }); form.reset(); setColleague(null); setMsg("Tickets cédés."); load();
            })}>
              <h2>Céder des tickets à un collègue</h2>
              <label>Matricule du collègue<input name="matricule" required maxLength={40} onChange={() => setColleague(null)} /></label>
              {colleague && <>
                <p className="tag" style={{ alignSelf: "flex-start" }}>Destinataire : {colleague.name}</p>
                <label>Nombre de tickets<input name="quantity" type="number" min={1} max={me.available} defaultValue={1} required /></label>
                <PinInput />
              </>}
              <button className="cta" disabled={busy}>{colleague ? "Céder" : "Vérifier le collègue"}</button>
            </form>
          )}
          <form className="card stack" onSubmit={submit(async (fd, form) => { await api("/agent/pin", { body: fd }); form.reset(); setMsg("PIN modifié."); })}>
            <h2>Changer mon PIN</h2>
            <PinInput name="current" label="PIN actuel" />
            <PinInput name="new" label="Nouveau PIN (4 chiffres, évitez 1234)" />
            <button className="cta" disabled={busy}>Modifier</button>
          </form>
          <div className="card"><span className="lab">Matricule {me.agent.matricule}{me.agent.department ? ` · ${me.agent.department}` : ""}</span><br />
            <button className="link-btn" onClick={async () => { await api("/agent/logout", { body: {} }); setMe(null); }}>Se déconnecter</button></div>
        </>}
      </main>
      <nav className="agent-nav">
        {([["home", "Ma carte", "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2M18 14h2v2M14 18h2v2h4"], ["order", "Commander", "M4 11h16M6 11a6 6 0 0112 0M3 15h18l-2 4H5z"], ["history", "Historique", "M12 7v5l3 2M21 12a9 9 0 11-9-9"], ["profile", "Profil", "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0"]] as const).map(([k, l, d]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => go(k)} aria-current={tab === k ? "page" : undefined}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>{l}
          </button>
        ))}
      </nav>
    </div>
  );
}
