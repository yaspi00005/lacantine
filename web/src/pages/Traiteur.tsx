import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, fcfa, TRAITEUR } from "../api";
import { useAuth } from "../auth";

export const EVENT_STATUS: Record<string, string> = { DEVIS: "Devis", CONFIRME: "Confirmé", REALISE: "Réalisé", FACTURE: "Facturé", SOLDE: "Soldé", ANNULE: "Annulé" };
type T = keyof typeof TRAITEUR;

export default function Traiteur() {
  const { can } = useAuth();
  const [type, setType] = useState<T | "">("");
  const [list, setList] = useState<any>({ data: [] });
  const [creating, setCreating] = useState(false);
  useEffect(() => { api(`/events?type=${type}`).then(setList); }, [type]);

  return (
    <>
      <div className="row"><h1>Traiteur</h1>{can("GERANT") && <button className="btn primary" onClick={() => setCreating(true)}>+ Devis</button>}</div>
      {creating && <NewEvent />}
      <div className="chips">
        <button className="chip" aria-pressed={type === ""} onClick={() => setType("")}>Tous</button>
        {(Object.keys(TRAITEUR) as T[]).map((t) => <button key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{TRAITEUR[t]}</button>)}
      </div>
      <div className="card table-wrap"><table>
        <thead><tr><th>N°</th><th>Client</th><th>Type</th><th>Date</th><th>Couverts</th><th>Total</th><th>Statut</th></tr></thead>
        <tbody>{list.data.map((e: any) => (
          <tr key={e.id}><td><Link to={`/traiteur/${e.id}`}>{e.number}</Link></td><td>{e.client?.name}</td><td>{TRAITEUR[e.type as T]}</td>
            <td>{new Date(e.event_date).toLocaleDateString("fr-FR")}</td><td>{e.covers}</td><td><strong>{fcfa(e.total)}</strong></td>
            <td><span className="tag">{EVENT_STATUS[e.status]}</span></td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}

function NewEvent() {
  const nav = useNavigate();
  const [clients, setClients] = useState<any[]>([]);
  const [type, setType] = useState<T>("COCKTAIL");
  const [error, setError] = useState("");
  useEffect(() => { api("/clients").then(setClients); }, []);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const ev = await api("/events", { body: { client_id: Number(f.client_id), type, event_date: f.event_date, covers: Number(f.covers), price_per_person: Number(f.price_per_person), deposit: Number(f.deposit || 0), options: [] } });
      nav(`/traiteur/${ev.id}`);
    } catch (err) { setError((err as Error).message); }
  };
  return (
    <form className="card stack" onSubmit={submit} style={{ maxWidth: 640 }}>
      <h2>Nouveau devis</h2>
      <div className="chips">{(Object.keys(TRAITEUR) as T[]).map((t) => <button type="button" key={t} className="chip" aria-pressed={type === t} onClick={() => setType(t)}>{TRAITEUR[t]}</button>)}</div>
      <label>Client<select name="client_id" required><option value="">— Choisir —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <div className="grid">
        <label>Date de prestation<input type="date" name="event_date" required /></label>
        <label>Couverts<input name="covers" inputMode="numeric" required /></label>
        <label>Prix par personne (FCFA)<input name="price_per_person" inputMode="numeric" required /></label>
        <label>Acompte reçu (FCFA)<input name="deposit" inputMode="numeric" /></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary">Créer le devis</button>
    </form>
  );
}
