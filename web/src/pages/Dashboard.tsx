import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fcfa } from "../api";
import { useAuth } from "../auth";
import UnpaidTable from "../components/UnpaidTable";

const LABELS: Record<string, string> = { DEJEUNER: "Déjeuner", TRAITEUR: "Traiteur", PETIT_DEJEUNER: "Petit-déjeuner", DEGUE: "Dégué" };

export default function Dashboard() {
  const { can } = useAuth();
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const [d, setD] = useState<any>(null);
  const load = () => api(`/dashboard?period=${period}`).then(setD);
  useEffect(() => { load(); }, [period]);

  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const max = d ? Math.max(1, ...Object.values<number>(d.by_rubrique)) : 1;

  return (
    <>
      <div className="row">
        <div><h1>Tableau de bord</h1><p className="lab" style={{ margin: 0 }}>{today}</p></div>
        <div className="row">
          <div className="chips">
            {(["day", "week", "month"] as const).map((p) => (
              <button key={p} className="chip" aria-pressed={period === p} onClick={() => setPeriod(p)}>{{ day: "Jour", week: "Semaine", month: "Mois" }[p]}</button>
            ))}
          </div>
          {can("ACHATS", "GERANT", "COMPTABLE") && <Link className="btn" to="/depenses?new=1">+ Dépense</Link>}
          {can("CAISSIER", "GERANT") && <Link className="btn primary" to="/vente">+ Vente</Link>}
        </div>
      </div>
      {!d ? <p>Chargement…</p> : (
        <>
          <div className="grid">
            <div className="card"><div className="lab">Chiffre d'affaires</div><div className="num">{fcfa(d.revenue)}</div></div>
            <div className="card"><div className="lab">Dépenses</div><div className="num">{fcfa(d.expenses)}</div><div className="lab">dont {fcfa(d.fixed_share)} de charges fixes au prorata</div></div>
            <div className="card"><div className="lab">Marge réelle</div><div className="num" style={{ color: "var(--vert)" }}>{fcfa(d.margin.amount)}</div><div className="lab">{d.margin.rate} % du CA</div></div>
            <div className="card"><div className="lab">Impayés clients</div><div className="num" style={{ color: "var(--alerte)" }}>{fcfa(d.unpaid_total)}</div><div className="lab">{d.unpaid_to_remind.length} commande(s) à relancer aujourd'hui</div></div>
          </div>
          <div className="grid">
            <div className="card stack">
              <h2>CA par rubrique</h2>
              {Object.entries<number>(d.by_rubrique).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                <div key={k} className="stack" style={{ gap: 4 }}>
                  <div className="row"><span>{LABELS[k]}</span><strong>{fcfa(v)}</strong></div>
                  <div className="bar"><i style={{ width: `${(v / max) * 100}%` }} /></div>
                </div>
              ))}
              <p className="lab" style={{ margin: 0 }}>Le CA traiteur est compté à la date de prestation.</p>
            </div>
            <div className="card stack">
              <h2>Alertes</h2>
              {d.alerts.length === 0 && <p className="lab">Aucune alerte.</p>}
              {d.alerts.map((a: any, i: number) => (
                <div key={i} className="row" style={{ justifyContent: "flex-start", flexWrap: "nowrap" }}><span className="tag warn">{a.tag}</span><span>{a.text}</span></div>
              ))}
            </div>
          </div>
          <div className="card stack">
            <div><h2>À relancer aujourd'hui</h2><p className="lab" style={{ margin: 0 }}>Rapport complet dans <Link to="/impayes">Impayés &amp; relances</Link></p></div>
            <UnpaidTable rows={d.unpaid_to_remind} onChange={load} />
          </div>
        </>
      )}
    </>
  );
}
