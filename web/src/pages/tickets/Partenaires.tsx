import { useEffect, useState, type FormEvent } from "react";
import { api, fcfa } from "../../api";
import { useAuth } from "../../auth";
import { errMsg } from "./shared";

export default function Partenaires() {
  const { can } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [form, setForm] = useState(false);
  const [error, setError] = useState("");
  const load = () => api<any[]>("/tickets/partners").then(setList);
  useEffect(() => { load(); }, []);

  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setError("");
    const fd = Object.fromEntries(new FormData(e.currentTarget));
    try { await api("/tickets/partners", { body: fd }); setForm(false); load(); } catch (err) { setError(errMsg(err)); }
  };
  const toggle = async (p: any) => { await api(`/tickets/partners/${p.id}`, { method: "PUT", body: { active: !p.active } }); load(); };

  return (
    <>
      <div className="row">
        <div><h1>Restaurants partenaires</h1><p className="lab" style={{ margin: 0 }}>Les tickets sont acceptés dans tous les partenaires actifs, et nulle part ailleurs.</p></div>
        {can("GERANT") && <button className="btn primary" onClick={() => setForm(!form)}>+ Partenaire</button>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {form && (
        <form onSubmit={add} className="card stack" style={{ gap: 14 }}>
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
            <label>Nom du restaurant<input name="name" required maxLength={120} /></label>
            <label>Contact<input name="contact" maxLength={120} /></label>
            <label>Téléphone<input name="phone" type="tel" maxLength={30} /></label>
            <label>Adresse<input name="address" maxLength={200} /></label>
          </div>
          <h3>Compte de validation du restaurant</h3>
          <p className="lab" style={{ margin: 0 }}>Le restaurant se connecte avec ce compte pour scanner les QR et valider les repas. Il ne voit que ses propres repas.</p>
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
            <label>Nom de l'utilisateur<input name="account_name" maxLength={100} /></label>
            <label>E-mail<input name="account_email" type="email" /></label>
            <label>Mot de passe (12 caractères min.)<input name="account_password" type="password" autoComplete="new-password" minLength={12} /></label>
          </div>
          <div><button className="btn primary">Enregistrer</button></div>
        </form>
      )}
      <div className="grid">
        {list.map((p) => (
          <div key={p.id} className="card" style={{ opacity: p.active ? 1 : 0.6 }}>
            <div className="kpi"><h2>{p.name}</h2>{p.active ? <span className="tag">Actif</span> : <span className="tag neutral">Suspendu</span>}</div>
            <div className="lab" style={{ marginTop: 6 }}>{[p.contact, p.phone, p.address].filter(Boolean).join(" · ") || "—"}</div>
            <div className="num" style={{ fontSize: 22 }}>{fcfa(p.month.amount)}</div>
            <div className="lab">{p.month.tickets} ticket(s) ce mois-ci</div>
            <div className="lab" style={{ marginTop: 8 }}>Compte : {p.users.length ? p.users.map((u: any) => u.email).join(", ") : "aucun"}</div>
            {can("GERANT") && <button className="link-btn" onClick={() => toggle(p)}>{p.active ? "Suspendre" : "Réactiver"}</button>}
          </div>
        ))}
        {list.length === 0 && <p className="lab">Aucun partenaire. Ajoutez les restaurants où vos agents peuvent manger.</p>}
      </div>
    </>
  );
}
