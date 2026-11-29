import { useEffect, useMemo, useState } from "react";
import { api, fcfa, METHODS, RUBRIQUES } from "../api";
import { useAuth } from "../auth";

type Product = { id: number; name: string; price: number };
type Rubrique = keyof typeof RUBRIQUES;

/** Saisie de vente : toucher un produit l'ajoute au ticket, + / − changent la quantité, total = quantité × prix. */
export default function Vente() {
  const { me } = useAuth();
  const [rubrique, setRubrique] = useState<Rubrique>("DEJEUNER");
  const [products, setProducts] = useState<Product[]>([]);
  const [ticket, setTicket] = useState<Record<number, number>>({});
  const [method, setMethod] = useState<keyof typeof METHODS>("ESPECES");
  const [clientId, setClientId] = useState("");
  const [clients, setClients] = useState<{ id: number; name: string }[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sales, setSales] = useState<any[]>([]);

  const loadSales = () => api(`/sales?rubrique=${rubrique}`).then(setSales).catch(() => {});
  useEffect(() => {
    api<Product[]>(`/products?rubrique=${rubrique}`).then(setProducts);
    setTicket({});
    loadSales();
  }, [rubrique]);
  useEffect(() => { if (method === "CREDIT") api("/clients").then(setClients); }, [method]);

  const lines = useMemo(() => products.filter((p) => ticket[p.id]).map((p) => ({ ...p, qty: ticket[p.id] })), [products, ticket]);
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const change = (id: number, d: number) => setTicket((t) => {
    const q = (t[id] ?? 0) + d;
    const { [id]: _, ...rest } = t;
    return q > 0 ? { ...t, [id]: q } : rest;
  });

  const save = async () => {
    setMsg(null);
    try {
      await api("/sales", { body: { rubrique, method, client_id: method === "CREDIT" ? Number(clientId) : null, items: lines.map((l) => ({ product_id: l.id, quantity: l.qty })) } });
      setTicket({});
      setMsg({ ok: true, text: `Vente de ${fcfa(total)} enregistrée.` });
      loadSales();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };

  return (
    <>
      <div className="row"><h1>Nouvelle vente</h1><span className="tag">Caisse ouverte · {me?.user.name}</span></div>
      <div className="chips">
        {(Object.keys(RUBRIQUES) as Rubrique[]).map((r) => <button key={r} className="chip" aria-pressed={rubrique === r} onClick={() => setRubrique(r)}>{RUBRIQUES[r]}</button>)}
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", alignItems: "start" }}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12 }}>
          {products.map((p) => (
            <button key={p.id} className="card" onClick={() => change(p.id, 1)} style={{ textAlign: "left", cursor: "pointer", font: "inherit", padding: 16, borderColor: ticket[p.id] ? "var(--vert)" : undefined }}>
              <strong style={{ display: "block" }}>{p.name}</strong>
              <span className="lab">{fcfa(p.price)}</span>
            </button>
          ))}
          {products.length === 0 && <p className="lab">Aucun produit dans cette rubrique.</p>}
        </div>
        <div className="card stack">
          <h2>Ticket</h2>
          <p className="lab" style={{ margin: 0 }}>Montant = quantité × prix</p>
          {lines.length === 0 && <p className="lab">Touchez un produit pour l'ajouter.</p>}
          {lines.map((l) => (
            <div key={l.id} className="row" style={{ flexWrap: "nowrap" }}>
              <span style={{ flex: 1 }}>{l.name}</span>
              <button className="chip" aria-label={`Retirer un ${l.name}`} onClick={() => change(l.id, -1)}>−</button>
              <strong aria-live="polite">{l.qty}</strong>
              <button className="chip" aria-label={`Ajouter un ${l.name}`} onClick={() => change(l.id, 1)}>+</button>
              <span style={{ minWidth: 80, textAlign: "right" }}>{fcfa(l.qty * l.price)}</span>
            </div>
          ))}
          <h3>Mode de paiement</h3>
          <div className="chips">
            {(["ESPECES", "ORANGE_MONEY", "WAVE", "CARTE", "CREDIT"] as const).map((m) => <button key={m} className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>{METHODS[m]}</button>)}
          </div>
          {method === "CREDIT" && (
            <label>Client (obligatoire pour une vente à crédit)
              <select value={clientId} onChange={(e) => setClientId(e.target.value)}><option value="">— Choisir —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            </label>
          )}
          <div className="row"><span>Total</span><span className="num">{fcfa(total)}</span></div>
          {msg && <p className={msg.ok ? "tag" : "error"} role="status">{msg.text}</p>}
          <button className="btn primary big" onClick={save} disabled={!lines.length || (method === "CREDIT" && !clientId)}>Enregistrer la vente</button>
        </div>
      </div>
      <div className="card stack">
        <div className="row"><h2>Ventes du jour · {RUBRIQUES[rubrique]}</h2><strong>{fcfa(sales.reduce((s, x) => s + x.total, 0))}</strong></div>
        <div className="table-wrap"><table>
          <thead><tr><th>Heure</th><th>Détail</th><th>Paiement</th><th>Vendeur</th><th>Montant</th></tr></thead>
          <tbody>{sales.map((s) => (
            <tr key={s.id}><td>{new Date(s.sold_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</td>
              <td>{s.items.map((i: any) => `${i.quantity} × ${i.label}`).join(", ")}</td>
              <td>{s.method === "CREDIT" ? <span className="tag warn">Crédit · {s.client?.name}</span> : METHODS[s.method as keyof typeof METHODS]}</td>
              <td>{s.cashier?.name}</td><td><strong>{fcfa(s.total)}</strong></td></tr>
          ))}</tbody>
        </table></div>
        <Cloture rubrique={rubrique} />
      </div>
    </>
  );
}

function Cloture({ rubrique }: { rubrique: Rubrique }) {
  const [open, setOpen] = useState(false);
  const [float, setFloat] = useState("0");
  const [counted, setCounted] = useState("");
  const [why, setWhy] = useState("");
  const [preview, setPreview] = useState<any>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { if (open) api(`/closures/preview?rubrique=${rubrique}&opening_float=${Number(float) || 0}`).then(setPreview).catch((e) => setMsg(e.message)); }, [open, float, rubrique]);
  const gap = preview && counted !== "" ? Number(counted) - preview.expected : 0;

  if (!open) return <button className="btn" onClick={() => setOpen(true)}>Clôturer le service</button>;
  return (
    <div className="stack" style={{ borderTop: "1px solid var(--bordure)", paddingTop: 16 }}>
      <h2>Clôture de caisse · {RUBRIQUES[rubrique]}</h2>
      <div className="grid">
        <label>Fond de caisse à l'ouverture<input inputMode="numeric" value={float} onChange={(e) => setFloat(e.target.value.replace(/\D/g, ""))} /></label>
        <label>Montant compté en caisse<input inputMode="numeric" value={counted} onChange={(e) => setCounted(e.target.value.replace(/\D/g, ""))} /></label>
      </div>
      {preview && <p>Espèces théoriques : <strong>{fcfa(preview.expected)}</strong> (ventes {fcfa(preview.cash_sales)} − dépenses {fcfa(preview.cash_expenses)})</p>}
      {counted !== "" && <p><span className={gap === 0 ? "tag" : "tag warn"}>Écart : {fcfa(gap)}</span></p>}
      {gap !== 0 && <label>Justification de l'écart (obligatoire)<input value={why} onChange={(e) => setWhy(e.target.value)} /></label>}
      {msg && <p className="error" role="alert">{msg}</p>}
      <p className="lab">Après validation, la journée est verrouillée. Réouverture : gérant uniquement, avec motif.</p>
      <button className="btn primary" disabled={counted === "" || (gap !== 0 && !why)} onClick={() =>
        api("/closures", { body: { rubrique, opening_float: Number(float), counted: Number(counted), justification: why || null } })
          .then(() => { setMsg(""); setOpen(false); alert("Service clôturé et verrouillé."); })
          .catch((e) => setMsg(e.message))}>Valider et verrouiller</button>
    </div>
  );
}
