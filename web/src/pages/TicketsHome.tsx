import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fcfa } from "../api";
import { useAuth } from "../auth";
import { dt, monthLabel, n } from "./tickets/shared";

export default function TicketsHome() {
  const { me, can } = useAuth();
  const [d, setD] = useState<any>(null);
  useEffect(() => { api("/tickets/dashboard").then(setD); }, []);
  if (!d) return <p className="lab">Chargement…</p>;
  const rate = d.distributed ? Math.round((d.consumed.tickets / d.distributed) * 100) : 0;
  const top = Math.max(1, ...d.by_partner.map((p: any) => p.tickets));
  return (
    <>
      <div className="row">
        <div><div className="lab" style={{ textTransform: "capitalize" }}>{monthLabel(d.period)}</div><h1 style={{ marginTop: 2 }}>Bonjour {me!.user.name.split(" ")[0]}</h1></div>
        {can("GERANT") && <div className="row" style={{ gap: 10 }}><Link className="btn" to="/agents">+ Agent</Link>{!d.allocation && <Link className="btn primary" to="/dotations">Doter le mois</Link>}</div>}
      </div>
      {!d.allocation && <p className="note" style={{ margin: 0 }}>La dotation de {monthLabel(d.period)} n'est pas encore faite. <Link to="/dotations">Doter les agents →</Link></p>}
      <div className="grid">
        <div className="card dark"><div className="kpi"><span className="lab">Consommé ce mois</span><span className="tag gold">{rate} % des tickets</span></div><div className="num" style={{ fontSize: 34 }}>{n(d.consumed.amount)} <span className="unit">FCFA</span></div><div className="lab" style={{ marginTop: 8 }}>{n(d.consumed.tickets)} ticket(s) utilisés</div></div>
        <div className="card"><div className="kpi"><span className="lab">Distribués ce mois</span></div><div className="num">{n(d.distributed)} <span className="unit">tickets</span></div><div className="lab" style={{ marginTop: 8 }}>{d.allocation ? `${d.allocation.tickets_per_agent} par agent` : "Dotation à faire"}</div></div>
        <div className="card"><div className="kpi"><span className="lab">Agents actifs</span>{d.without_pin > 0 && <span className="tag warn">{d.without_pin} sans PIN</span>}</div><div className="num">{n(d.agents)}</div><div className="lab" style={{ marginTop: 8 }}>Solde total : {n(d.balance_total)} ticket(s)</div></div>
        <div className="card"><div className="kpi"><span className="lab">À régler ({monthLabel(d.previous_due.period)})</span>{d.previous_due.rows.length > 0 && <span className="tag warn">{d.previous_due.rows.length} relevé(s)</span>}</div><div className="num">{n(d.previous_due.amount)} <span className="unit">FCFA</span></div><Link to={`/releves?period=${d.previous_due.period}`} style={{ display: "inline-block", marginTop: 10, fontSize: 13, fontWeight: 600 }}>Voir les relevés →</Link></div>
      </div>
      <div className="row" style={{ alignItems: "stretch", gap: 18 }}>
        <div className="card" style={{ flex: "1 1 320px", minWidth: 0 }}>
          <h2>Consommation par restaurant</h2>
          {d.by_partner.length === 0 && <p className="lab">Aucun repas ce mois-ci.</p>}
          {d.by_partner.map((p: any) => (
            <div key={p.name} style={{ padding: "11px 0", borderTop: "1px solid var(--bordure)" }}>
              <div className="row"><span>{p.name}</span><strong>{fcfa(p.amount)}</strong></div>
              <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${(p.tickets / top) * 100}%` }} /></div>
            </div>
          ))}
        </div>
        <div className="card" style={{ flex: "2 1 420px", minWidth: 0 }}>
          <h2 style={{ marginBottom: 6 }}>Derniers repas</h2>
          {d.recent.length === 0 && <p className="lab">Aucun repas pour l'instant.</p>}
          {d.recent.map((m: any) => (
            <div key={m.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderTop: "1px solid var(--bordure)" }}>
              <span className="avatar">{-m.quantity}</span>
              <span style={{ flex: 1 }}><strong>{m.agent.first_name} {m.agent.last_name}</strong><br /><span className="lab">{m.partner?.name}</span></span>
              <span className="lab">{dt(m.created_at)}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
