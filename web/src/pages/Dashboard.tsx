import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fcfa } from "../api";
import { useAuth } from "../auth";
import UnpaidTable from "../components/UnpaidTable";

type Period = "day" | "week" | "month";
const RUBRIQUES: [string, string, string][] = [["DEJEUNER", "Déjeuner", "var(--vert)"], ["TRAITEUR", "Traiteur", "var(--safran)"], ["PETIT_DEJEUNER", "Petit-déjeuner", "var(--nuit)"], ["DEGUE", "Dégué", "var(--sauge)"]];
const PERIOD: Record<Period, [string, string]> = { day: ["Jour", "du jour"], week: ["Semaine", "de la semaine"], month: ["Mois", "du mois"] };
const n = (v: number) => new Intl.NumberFormat("fr-FR").format(v).replace(/\u202f|\u00a0/g, " ");
const pct = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " %";

// Courbe de tendance des 7 derniers jours
function Spark({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(1, ...values), min = Math.min(...values), span = Math.max(1, max - min);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 200},${26 - ((v - min) / span) * 22}`).join(" ");
  return <svg aria-hidden="true" width="100%" height="30" viewBox="0 0 200 30" preserveAspectRatio="none" style={{ marginTop: 6 }}><polyline points={pts} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>;
}

export default function Dashboard() {
  const { me, can } = useAuth();
  const [period, setPeriod] = useState<Period>("day");
  const [d, setD] = useState<any>(null);
  const load = () => api(`/dashboard?period=${period}`).then(setD);
  useEffect(() => { load(); }, [period]);

  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const first = me!.user.name.split(" ")[0];

  return (
    <>
      <div className="row">
        <div>
          <div className="lab" style={{ textTransform: "capitalize" }}>{today}</div>
          <h1 style={{ marginTop: 2 }}>Bonjour {first}, voici votre {period === "day" ? "journée" : period === "week" ? "semaine" : "mois"}</h1>
        </div>
        <div className="row" style={{ gap: 10 }}>
          <div className="seg" role="group" aria-label="Période">
            {(Object.keys(PERIOD) as Period[]).map((p) => <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{PERIOD[p][0]}</button>)}
          </div>
          {can("ACHATS", "GERANT", "COMPTABLE") && <Link className="btn" to="/depenses?new=1">+ Dépense</Link>}
          {can("CAISSIER", "GERANT") && <Link className="btn primary" to="/vente">+ Nouvelle vente</Link>}
        </div>
      </div>
      {!d ? <p className="lab">Chargement…</p> : <Body d={d} period={period} reload={load} />}
    </>
  );
}

function Body({ d, period, reload }: { d: any; period: Period; reload: () => void }) {
  const series: { date: string; revenue: number; expenses: number }[] = d.series;
  const evo = d.prev_revenue > 0 ? Math.round(((d.revenue - d.prev_revenue) / d.prev_revenue) * 100) : null;
  const vs = { day: "vs hier", week: "vs sem. préc.", month: "vs mois préc." }[period];
  const weekRev = series.reduce((s, x) => s + x.revenue, 0), weekExp = series.reduce((s, x) => s + x.expenses, 0);
  const weekMargin = weekRev - weekExp;
  const top = Math.max(1, ...series.flatMap((x) => [x.revenue, x.expenses]));
  const rub = RUBRIQUES.map(([k, label, color]) => ({ k, label, color, v: Number(d.by_rubrique[k] ?? 0) }));
  const total = rub.reduce((s, r) => s + r.v, 0);
  const k = (v: number) => (v >= 1000 ? Math.round(v / 1000) + " k" : String(v));

  return (
    <>
      <div className="grid">
        <div className="card dark">
          <div className="kpi"><span className="lab">Marge réelle {PERIOD[period][1]}</span><span className="tag gold">{pct(d.margin.rate)} du CA</span></div>
          <div className="num" style={{ fontSize: 34, color: d.margin.amount < 0 ? "#F2A08C" : undefined }}>{n(d.margin.amount)} <span className="unit">FCFA</span></div>
          <div className="lab" style={{ marginTop: 8 }}>Charges fixes au prorata incluses</div>
        </div>
        <div className="card">
          <div className="kpi"><span className="lab">Chiffre d'affaires</span>{evo !== null && <span className={`tag ${evo < 0 ? "danger" : ""}`}>{evo < 0 ? "↓" : "↑"} {Math.abs(evo)} % {vs}</span>}</div>
          <div className="num">{n(d.revenue)} <span className="unit">FCFA</span></div>
          <Spark values={series.map((x) => x.revenue)} color="var(--vert)" />
        </div>
        <div className="card">
          <div className="kpi"><span className="lab">Dépenses</span><span className="tag neutral">dont {n(d.fixed_share)} fixes</span></div>
          <div className="num">{n(d.expenses)} <span className="unit">FCFA</span></div>
          <Spark values={series.map((x) => x.expenses)} color="var(--depense)" />
        </div>
        <div className="card">
          <div className="kpi"><span className="lab">Impayés clients</span>{d.unpaid_to_remind.length > 0 && <span className="tag warn">{d.unpaid_to_remind.length} à relancer</span>}</div>
          <div className="num">{n(d.unpaid_total)} <span className="unit">FCFA</span></div>
          <Link to="/impayes" style={{ display: "inline-block", marginTop: 10, fontSize: 13, fontWeight: 600 }}>Voir le rapport des impayés →</Link>
        </div>
      </div>

      <div className="row" style={{ alignItems: "stretch", gap: 18 }}>
        <div className="card" style={{ flex: "2 1 460px", minWidth: 0 }}>
          <div className="row">
            <div><h2>Chiffre d'affaires et dépenses</h2><div className="lab" style={{ marginTop: 3 }}>7 derniers jours · marge de la semaine {fcfa(weekMargin)}{weekRev > 0 && ` (${pct(Math.round((weekMargin / weekRev) * 1000) / 10)})`}</div></div>
            <div className="row" style={{ gap: 14, fontSize: 13 }}>
              <span><i className="dot" style={{ background: "var(--vert)" }} />CA</span>
              <span><i className="dot" style={{ background: "var(--safran)" }} />Dépenses</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 190, marginTop: 18, borderBottom: "1px solid #E3E8E3" }} role="img" aria-label="CA et dépenses par jour sur 7 jours">
            {series.map((x) => (
              <div key={x.date} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }} title={`${new Date(x.date).toLocaleDateString("fr-FR")} : CA ${fcfa(x.revenue)}, dépenses ${fcfa(x.expenses)}`}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--texte-3)" }}>{k(x.revenue)}</span>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 4 }}>
                  <div className="col" style={{ background: "var(--vert)", height: Math.max(2, (x.revenue / top) * 140) }} />
                  <div className="col" style={{ background: "var(--safran)", height: Math.max(2, (x.expenses / top) * 140) }} />
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            {series.map((x) => <span key={x.date} style={{ flex: 1, textAlign: "center", fontSize: 12, color: "var(--texte-2)", textTransform: "capitalize" }}>{new Date(x.date).toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}</span>)}
          </div>
        </div>

        <div className="card" style={{ flex: "1 1 300px", minWidth: 0 }}>
          <h2>Répartition du CA {PERIOD[period][1]}</h2>
          <div style={{ display: "flex", height: 14, borderRadius: 999, overflow: "hidden", margin: "18px 0 8px", gap: 2, background: "var(--neutre)" }}>
            {total > 0 && rub.filter((r) => r.v > 0).map((r) => <div key={r.k} style={{ width: `${(r.v / total) * 100}%`, background: r.color }} />)}
          </div>
          {rub.map((r) => (
            <div key={r.k} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 0", borderTop: "1px solid var(--bordure)", fontSize: 14 }}>
              <i className="dot" style={{ background: r.color, marginRight: 0 }} />
              <span style={{ flex: 1 }}>{r.label}</span>
              <span className="lab">{total ? pct(Math.round((r.v / total) * 1000) / 10) : "—"}</span>
              <span style={{ minWidth: 72, textAlign: "right", fontWeight: 600 }}>{n(r.v)}</span>
            </div>
          ))}
          <p className="lab" style={{ margin: "8px 0 0" }}>Le traiteur est compté à la date de prestation.</p>
        </div>
      </div>

      <div className="row" style={{ alignItems: "stretch", gap: 18 }}>
        <div className="card" style={{ flex: "2 1 460px", minWidth: 0 }}>
          <div className="row" style={{ marginBottom: 10 }}><h2>À relancer aujourd'hui</h2><Link to="/impayes" style={{ fontSize: 13, fontWeight: 600 }}>Rapport complet →</Link></div>
          <UnpaidTable rows={d.unpaid_to_remind} onChange={reload} compact />
        </div>
        <div className="card" style={{ flex: "1 1 300px", minWidth: 0 }}>
          <h2 style={{ marginBottom: 6 }}>À surveiller</h2>
          {d.alerts.length === 0 && <p className="lab">Rien à signaler.</p>}
          {d.alerts.map((a: any, i: number) => (
            <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 0", borderTop: "1px solid var(--bordure)" }}>
              <span className="alert-tag">{a.tag}</span>
              <span style={{ fontSize: 14, lineHeight: 1.4 }}>{a.text}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
