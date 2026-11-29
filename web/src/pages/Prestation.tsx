import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, CATEGORIES, fcfa, TRAITEUR } from "../api";
import { useAuth } from "../auth";
import { EVENT_STATUS } from "./Traiteur";

const STEPS = ["DEVIS", "CONFIRME", "REALISE", "FACTURE", "SOLDE"];
const NEXT: Record<string, [string, string]> = { DEVIS: ["CONFIRME", "Marquer « Confirmé »"], CONFIRME: ["REALISE", "Marquer « Réalisé »"], REALISE: ["FACTURE", "Marquer « Facturé »"] };

export default function Prestation() {
  const { id } = useParams();
  const { can } = useAuth();
  const [e, setE] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const load = () => api(`/events/${id}`).then(setE);
  useEffect(() => { load(); }, [id]);
  if (!e) return <p>Chargement…</p>;

  const step = STEPS.indexOf(e.status);
  const days = Math.ceil((new Date(e.event_date).getTime() - Date.now()) / 86400000);
  const move = (status: string) => api(`/events/${e.id}/status`, { body: { status } }).then(load).catch((x) => setMsg(x.message));
  const remind = async () => {
    const win = window.open("", "_blank");
    try { const r = await api("/unpaid/remind", { body: { kind: "event", id: e.id } }); if (win) win.location.href = r.whatsapp_url; load(); }
    catch (x) { win?.close(); setMsg((x as Error).message); }
  };

  return (
    <>
      <p className="lab" style={{ margin: 0 }}><Link to="/">Tableau de bord</Link> / <Link to="/traiteur">Traiteur</Link></p>
      <div className="row">
        <div>
          <h1>{TRAITEUR[e.type as keyof typeof TRAITEUR]} — {e.client.name}</h1>
          <p className="lab" style={{ margin: 0 }}>{e.number} · Prestation le {new Date(e.event_date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}{days >= 0 && ` · J-${days}`}</p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => window.print()}>Devis PDF</button>
          {can("GERANT", "COMPTABLE") && e.balance_due > 0 && <button className="btn wa" onClick={remind}>Relancer par WhatsApp</button>}
          {can("GERANT") && NEXT[e.status] && <button className="btn primary" onClick={() => move(NEXT[e.status][0])}>{NEXT[e.status][1]}</button>}
        </div>
      </div>
      {msg && <p className="error" role="alert">{msg}</p>}
      <ol className="chips" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {STEPS.map((s, i) => <li key={s} className="tag" style={{ opacity: i <= step ? 1 : 0.55, background: i === step ? "var(--vert)" : undefined, color: i === step ? "#fff" : undefined }}>{i + 1} · {EVENT_STATUS[s]}</li>)}
      </ol>
      <div className="grid" style={{ alignItems: "start" }}>
        <div className="card stack">
          <h2>Montant de la prestation</h2>
          <div className="row"><span>{e.covers} couverts × {fcfa(e.price_per_person)} / personne</span><strong>{fcfa(e.covers * e.price_per_person)}</strong></div>
          {(e.options ?? []).map((o: any, i: number) => <div key={i} className="row"><span>Option · {o.label}</span><span>{fcfa(o.amount)}</span></div>)}
          {e.discount > 0 && <div className="row"><span>Remise ({e.discount_reason})</span><span>− {fcfa(e.discount)}</span></div>}
          <div className="row" style={{ borderTop: "1px solid var(--bordure)", paddingTop: 8 }}><strong>Total</strong><span className="num">{fcfa(e.total)}</span></div>
          <div className="row"><span>Acompte reçu</span><span>{fcfa(e.deposit)}</span></div>
          <div className="row"><strong>Solde à encaisser</strong><strong style={{ color: "var(--alerte)" }}>{fcfa(e.balance_due)}</strong></div>
        </div>
        <div className="card stack">
          <div className="row"><h2>Achats liés à la prestation</h2><Link className="btn" to="/depenses?new=1">+ Achat traiteur</Link></div>
          {e.expenses.map((x: any) => <div key={x.id} className="row"><span>{x.supplier}<div className="lab">{CATEGORIES[x.category as keyof typeof CATEGORIES]} · {x.status.toLowerCase()}</div></span><span>{fcfa(x.amount)}</span></div>)}
          <div className="row"><strong>Total des achats</strong><strong>{fcfa(e.purchases)}</strong></div>
          <div className="card" style={{ background: "var(--vert-clair)", border: 0 }}>
            <div className="lab">Marge de la prestation</div><div className="num">{fcfa(e.margin.amount)}</div>
            <div className="lab">{e.margin.rate} % · {fcfa(e.total)} de CA − {fcfa(e.purchases)} d'achats</div>
          </div>
        </div>
      </div>
      <div className="card">
        <h2>Client</h2>
        <p>{e.client.name} · WhatsApp : {e.client.phone ?? "—"} · consentement relances : {e.client.whatsapp_consent ? "oui" : "non"}</p>
        {e.last_reminder && <p className="lab">Dernière relance : {new Date(e.last_reminder.created_at).toLocaleString("fr-FR")} par {e.last_reminder.user?.name}</p>}
      </div>
    </>
  );
}
