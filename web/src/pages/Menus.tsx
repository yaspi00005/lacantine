import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, fcfa } from "../api";

const DAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

export default function Menus() {
  const [items, setItems] = useState<any[]>([]);
  const [kind, setKind] = useState<"weekday" | "date">("weekday");
  const [error, setError] = useState("");
  const load = () => api("/menus").then(setItems);
  useEffect(() => { load(); }, []);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      await api("/menus", { body: {
        name: f.name, description: f.description || null, allergens: f.allergens || null, price: Number(f.price), section: f.section,
        weekday: kind === "weekday" ? Number(f.weekday) : null, menu_date: kind === "date" ? f.menu_date : null, published: f.published === "on",
      } });
      e.currentTarget.reset();
      setError("");
      load();
    } catch (err) { setError((err as Error).message); }
  };
  const toggle = (m: any, field: "published" | "sold_out") => api(`/menus/${m.id}`, { method: "PUT", body: { [field]: !m[field] } }).then(load);

  return (
    <>
      <div className="row"><h1>Menus du jour</h1><Link className="btn" to="/menu" target="_blank">Voir la page publique</Link></div>
      <form className="card stack" onSubmit={submit} style={{ maxWidth: 720 }}>
        <h2>Ajouter un plat</h2>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={kind === "weekday"} onClick={() => setKind("weekday")}>Récurrent (chaque semaine)</button>
          <button type="button" className="chip" aria-pressed={kind === "date"} onClick={() => setKind("date")}>Ponctuel (date précise)</button>
        </div>
        <div className="grid">
          <label>Plat<input name="name" required maxLength={120} /></label>
          <label>Prix (FCFA)<input name="price" inputMode="numeric" required /></label>
          {kind === "weekday"
            ? <label>Jour<select name="weekday">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
            : <label>Date<input type="date" name="menu_date" required /></label>}
          <label>Section<select name="section"><option value="PLATS">Plats</option><option value="BOISSONS_DESSERTS">Boissons et desserts</option></select></label>
        </div>
        <label>Description<input name="description" maxLength={255} /></label>
        <label>Allergènes<input name="allergens" maxLength={120} /></label>
        <label style={{ flexDirection: "row", alignItems: "center" }}><input type="checkbox" name="published" style={{ width: 20, minHeight: 20 }} defaultChecked /> Publier sur la page publique</label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary">Ajouter</button>
      </form>
      <div className="card table-wrap"><table>
        <thead><tr><th>Quand</th><th>Plat</th><th>Prix</th><th>Type</th><th>Publié</th><th>Épuisé</th></tr></thead>
        <tbody>{items.map((m) => (
          <tr key={m.id}><td>{m.menu_date ? new Date(m.menu_date).toLocaleDateString("fr-FR") : `Chaque ${DAYS[m.weekday].toLowerCase()}`}</td>
            <td>{m.name}</td><td>{fcfa(m.price)}</td><td><span className={m.menu_date ? "tag warn" : "tag"}>{m.menu_date ? "Ponctuel" : "Récurrent"}</span></td>
            <td><button className="chip" aria-pressed={m.published} onClick={() => toggle(m, "published")}>{m.published ? "Oui" : "Non"}</button></td>
            <td><button className="chip" aria-pressed={m.sold_out} onClick={() => toggle(m, "sold_out")}>{m.sold_out ? "Épuisé" : "Disponible"}</button></td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
