import { useEffect, useState } from "react";
import { api, fcfa } from "../../api";
import { MonthPicker, dt, errMsg, monthLabel, n } from "./shared";

export default function MesRepas() {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState("");
  const load = () => api(`/tickets/meals?period=${period}`).then(setD);
  useEffect(() => { load(); }, [period]);
  const cancel = async (id: number) => {
    if (!confirm("Annuler ce repas ? Les tickets seront rendus à l'agent.")) return;
    try { await api(`/tickets/meals/${id}/cancel`, { body: {} }); load(); } catch (e) { setError(errMsg(e)); }
  };
  const today = new Date().toDateString();
  return (
    <>
      <div className="row"><div><h1>Mes repas</h1><p className="lab" style={{ margin: 0 }}>Relevé réglé par l'entreprise après la fin du mois.</p></div><MonthPicker value={period} onChange={setPeriod} /></div>
      {error && <p className="error" role="alert">{error}</p>}
      {d && (
        <>
          <div className="grid">
            <div className="card dark"><span className="lab" style={{ textTransform: "capitalize" }}>{monthLabel(d.period)}</span><div className="num" style={{ fontSize: 32 }}>{n(d.totals.amount)} <span className="unit">FCFA</span></div><div className="lab" style={{ marginTop: 8 }}>{n(d.totals.tickets)} ticket(s)</div></div>
            <div className="card"><span className="lab">Règlement</span><div className="num" style={{ fontSize: 22 }}>{d.statement?.paid_at ? `Réglé le ${new Date(d.statement.paid_at).toLocaleDateString("fr-FR")}` : "En attente"}</div>{d.statement?.payment_ref && <div className="lab" style={{ marginTop: 8 }}>Réf. {d.statement.payment_ref}</div>}</div>
          </div>
          <div className="card"><div className="table-wrap"><table>
            <thead><tr><th>Date</th><th>Agent</th><th>Tickets</th><th>Montant</th><th></th></tr></thead>
            <tbody>
              {d.meals.map((m: any) => (
                <tr key={m.id} style={{ opacity: m.cancellation ? 0.5 : 1 }}>
                  <td>{dt(m.created_at)}</td><td>{m.agent.first_name} {m.agent.last_name}</td><td>{-m.quantity}</td><td>{fcfa(-m.quantity * m.ticket_value)}</td>
                  <td style={{ textAlign: "right" }}>{m.cancellation ? <span className="tag neutral">Annulé</span> : new Date(m.created_at).toDateString() === today && <button className="link-btn" style={{ margin: 0, padding: 0 }} onClick={() => cancel(m.id)}>Annuler</button>}</td>
                </tr>
              ))}
              {d.meals.length === 0 && <tr><td colSpan={5} className="lab">Aucun repas sur cette période.</td></tr>}
            </tbody>
          </table></div></div>
        </>
      )}
    </>
  );
}
