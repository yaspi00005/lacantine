import { useEffect, useState } from "react";
import { api } from "../../api";
import { errMsg } from "./shared";

/** Restaurant partenaire : commandes passées par les agents pour une journée. */
export default function Commandes() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [list, setList] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = () => api<any>(`/tickets/orders?date=${date}`).then((r) => setList(r.orders));
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [date]);
  const act = async (id: number, what: "serve" | "refuse") => {
    if (what === "refuse" && !confirm("Refuser cette commande ? Les tickets restent à l'agent.")) return;
    setError(""); try { await api(`/tickets/orders/${id}/${what}`, { body: {} }); load(); } catch (e) { setError(errMsg(e)); }
  };
  const pending = list.filter((o) => o.status === "PENDING");
  return (
    <>
      <div className="row"><div><h1>Commandes</h1><p className="lab" style={{ margin: 0 }}>{pending.length} en attente · {pending.reduce((s, o) => s + o.quantity, 0)} repas</p></div>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: 180 }} aria-label="Date" /></div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="grid">
        {list.map((o) => (
          <div key={o.id} className="card" style={{ opacity: o.status === "PENDING" ? 1 : 0.55 }}>
            <div className="kpi"><h2>{o.agent.first_name} {o.agent.last_name}</h2><span className="tag gold">{o.quantity} repas</span></div>
            <div className="lab" style={{ marginTop: 4 }}>{o.agent.matricule ?? ""}{o.agent.department ? ` · ${o.agent.department}` : ""} · n° {o.id}</div>
            {o.note && <p style={{ margin: "10px 0 0" }}>« {o.note} »</p>}
            {o.status === "PENDING" ? <div className="row" style={{ marginTop: 14 }}><button className="btn primary" onClick={() => act(o.id, "serve")}>Servie</button><button className="link-btn" style={{ margin: 0 }} onClick={() => act(o.id, "refuse")}>Refuser</button></div>
              : <span className={`tag ${o.status === "SERVED" ? "" : "neutral"}`} style={{ marginTop: 12, display: "inline-block" }}>{o.status === "SERVED" ? "Servie" : "Annulée"}</span>}
          </div>
        ))}
        {list.length === 0 && <p className="lab">Aucune commande pour cette date.</p>}
      </div>
    </>
  );
}
