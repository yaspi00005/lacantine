import { useEffect, useState } from "react";
import { api, fcfa } from "../../api";
import { useAuth } from "../../auth";
import { errMsg, monthLabel, n } from "./shared";

export default function Dotations() {
  const { can } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [p, setP] = useState<any>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => { api("/tickets/allocations").then(setList); api("/tickets/allocations/preview").then(setP); };
  useEffect(load, []);

  const doIt = async () => {
    if (!confirm(`Créditer ${p.tickets_per_agent} tickets à ${p.agents} agent(s) pour ${monthLabel(p.period)} ?${p.leftover === "EXPIRE" ? " Les tickets restants du mois précédent expireront." : ""}`)) return;
    setError(""); setBusy(true);
    try { await api("/tickets/allocations", { body: {} }); load(); } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <div><h1>Dotations mensuelles</h1><p className="lab" style={{ margin: 0 }}>Une dotation par mois crédite tous les agents actifs en un clic.</p></div>
      {error && <p className="error" role="alert">{error}</p>}
      {p && (
        <div className="card dark" style={{ maxWidth: 720 }}>
          <div className="kpi"><span className="lab" style={{ textTransform: "capitalize" }}>{monthLabel(p.period)}</span>{p.exists ? <span className="tag gold">Faite</span> : <span className="tag gold">À faire</span>}</div>
          <div className="num" style={{ fontSize: 30 }}>{n(p.total_tickets)} <span className="unit">tickets · {fcfa(p.total_amount)}</span></div>
          <div className="lab" style={{ marginTop: 8 }}>{p.agents} agent(s) actif(s) × {p.tickets_per_agent} tickets à {fcfa(p.ticket_value)} · reste du mois précédent : {p.leftover === "EXPIRE" ? "expire" : "reporté"}</div>
          {can("GERANT") && !p.exists && <button className="cta" style={{ marginTop: 18, maxWidth: 320 }} disabled={busy || p.agents === 0} onClick={doIt}>{busy ? "Dotation…" : "Doter les agents"}</button>}
        </div>
      )}
      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Historique</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Mois</th><th>Agents</th><th>Par agent</th><th>Valeur</th><th>Distribués</th><th>Expirés</th><th>Statut</th></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id}><td style={{ textTransform: "capitalize" }}><strong>{monthLabel(a.period)}</strong></td><td>{a.agents_count}</td><td>{a.tickets_per_agent}</td><td>{fcfa(a.ticket_value)}</td><td>{n(a.distributed)}</td><td>{n(a.expired)}</td><td>{a.closed_at ? <span className="tag neutral">Clôturée</span> : <span className="tag">En cours</span>}</td></tr>
              ))}
              {list.length === 0 && <tr><td colSpan={7} className="lab">Aucune dotation pour l'instant.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
