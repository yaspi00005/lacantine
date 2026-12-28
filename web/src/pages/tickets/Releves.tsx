import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, fcfa } from "../../api";
import { useAuth } from "../../auth";
import { MonthPicker, dt, errMsg, monthLabel, n } from "./shared";

const prevMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7); };

export default function Releves() {
  const [params, setParams] = useSearchParams();
  const period = params.get("period") ?? prevMonth();
  const [d, setD] = useState<any>(null);
  useEffect(() => { api(`/tickets/statements?period=${period}`).then(setD); }, [period]);
  return (
    <>
      <div className="row">
        <div><h1>Relevés de fin de mois</h1><p className="lab" style={{ margin: 0 }}>Les repas sont réglés à chaque restaurant après la fin du mois.</p></div>
        <MonthPicker value={period} onChange={(v) => setParams({ period: v })} />
      </div>
      {d && (
        <>
          <div className="grid">
            <div className="card dark"><span className="lab" style={{ textTransform: "capitalize" }}>Total {monthLabel(d.period)}</span><div className="num" style={{ fontSize: 32 }}>{n(d.totals.amount)} <span className="unit">FCFA</span></div><div className="lab" style={{ marginTop: 8 }}>{n(d.totals.tickets)} ticket(s) consommés</div></div>
            <div className="card"><span className="lab">Statut du mois</span><div className="num" style={{ fontSize: 22 }}>{d.closed ? "Terminé : à régler" : "En cours"}</div><div className="lab" style={{ marginTop: 8 }}>{d.rows.filter((r: any) => r.statement?.paid_at).length} / {d.rows.length} relevé(s) réglé(s)</div></div>
          </div>
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Restaurant</th><th>Tickets</th><th>Montant</th><th>Statut</th><th></th></tr></thead>
                <tbody>
                  {d.rows.map((r: any) => (
                    <tr key={r.partner.id}>
                      <td><strong>{r.partner.name}</strong><br /><span className="lab">{r.partner.contact ?? ""}</span></td>
                      <td>{n(r.tickets)}</td><td style={{ fontFamily: "var(--titre)", fontWeight: 700 }}>{fcfa(r.amount)}</td>
                      <td>{r.statement?.paid_at ? <span className="tag">Réglé</span> : d.closed ? <span className="tag warn">À régler</span> : <span className="tag neutral">Mois en cours</span>}</td>
                      <td style={{ textAlign: "right" }}><Link to={`/releves/${r.partner.id}?period=${d.period}`} style={{ fontWeight: 600 }}>Détail →</Link></td>
                    </tr>
                  ))}
                  {d.rows.length === 0 && <tr><td colSpan={5} className="lab">Aucun repas sur cette période.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}

export function ReleveDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { can } = useAuth();
  const period = params.get("period") ?? prevMonth();
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState("");
  const load = () => api(`/tickets/statements/${id}?period=${period}`).then(setD);
  useEffect(() => { load(); }, [id, period]);
  if (!d) return <p className="lab">Chargement…</p>;
  const closed = d.period < new Date().toISOString().slice(0, 7);
  const pay = async () => {
    const ref = prompt(`Régler ${fcfa(d.totals.amount)} à ${d.partner.name}. Référence du paiement (virement, chèque, Orange Money…) :`);
    if (ref === null) return;
    try { await api(`/tickets/statements/${id}/pay`, { body: { period, payment_ref: ref } }); load(); } catch (e) { setError(errMsg(e)); }
  };
  return (
    <div className="print-sheet">
      <div className="row no-print"><Link to={`/releves?period=${period}`}>← Relevés</Link><div className="row"><button className="btn" onClick={() => window.print()}>Imprimer / PDF</button>{can("GERANT") && closed && !d.statement?.paid_at && d.totals.tickets > 0 && <button className="btn primary" onClick={pay}>Marquer comme réglé</button>}</div></div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="card">
        <div className="row"><div><div className="lab">Relevé de repas · <span style={{ textTransform: "capitalize" }}>{monthLabel(d.period)}</span></div><h1 style={{ marginTop: 2 }}>{d.partner.name}</h1></div>
          <div style={{ textAlign: "right" }}><div className="num" style={{ marginTop: 0 }}>{fcfa(d.totals.amount)}</div><div className="lab">{n(d.totals.tickets)} ticket(s)</div>{d.statement?.paid_at && <span className="tag">Réglé le {new Date(d.statement.paid_at).toLocaleDateString("fr-FR")}{d.statement.payment_ref ? ` · ${d.statement.payment_ref}` : ""}</span>}</div></div>
        <div className="table-wrap" style={{ marginTop: 16 }}>
          <table>
            <thead><tr><th>Date</th><th>Agent</th><th>Matricule</th><th>Service</th><th>Tickets</th><th>Montant</th></tr></thead>
            <tbody>
              {d.meals.map((m: any) => (
                <tr key={m.id}><td>{dt(m.created_at)}</td><td>{m.agent.first_name} {m.agent.last_name}</td><td>{m.agent.matricule ?? "—"}</td><td>{m.agent.department ?? "—"}</td><td>{-m.quantity}</td><td>{fcfa(-m.quantity * m.ticket_value)}</td></tr>
              ))}
              {d.meals.length === 0 && <tr><td colSpan={6} className="lab">Aucun repas.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
