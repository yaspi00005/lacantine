import { useEffect, useState } from "react";
import { api, fcfa } from "../api";
import UnpaidTable, { type UnpaidRow } from "../components/UnpaidTable";

const BUCKETS = ["Tous", "0-7 j", "8-30 j", "+30 j"];

export default function Impayes() {
  const [rows, setRows] = useState<UnpaidRow[]>([]);
  const [bucket, setBucket] = useState("Tous");
  const load = () => api<UnpaidRow[]>("/unpaid").then(setRows);
  useEffect(() => { load(); }, []);
  const shown = bucket === "Tous" ? rows : rows.filter((r) => r.bucket === bucket);

  return (
    <>
      <div className="row">
        <div><h1>Impayés &amp; relances</h1><p className="lab" style={{ margin: 0 }}>Ventes à crédit et prestations traiteur non soldées</p></div>
        <button className="btn" onClick={() => window.print()}>Exporter (PDF)</button>
      </div>
      <div className="card"><div className="lab">Total dû · {rows.length} commande(s)</div><div className="num" style={{ color: "var(--alerte)" }}>{fcfa(rows.reduce((s, r) => s + r.due, 0))}</div></div>
      <div className="chips">{BUCKETS.map((b) => <button key={b} className="chip" aria-pressed={bucket === b} onClick={() => setBucket(b)}>{b}</button>)}</div>
      <div className="card"><UnpaidTable rows={shown} onChange={load} /></div>
      <p className="lab">Le bouton ouvre WhatsApp avec le message déjà rédigé : vérifiez puis appuyez sur Envoyer. Une relance maximum par commande et par 24 h.</p>
    </>
  );
}
