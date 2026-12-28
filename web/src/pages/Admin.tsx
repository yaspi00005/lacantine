import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";

export default function Admin() {
  const { can, app } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any>({ data: [] });
  const [error, setError] = useState("");
  const load = () => {
    if (can()) api("/users").then(setUsers);
    api("/audit").then(setLogs);
  };
  useEffect(load, []);

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await api("/users", { body: Object.fromEntries(new FormData(e.currentTarget)) });
      e.currentTarget.reset();
      setError("");
      load();
    } catch (err) { setError(err instanceof ApiError && err.fields ? Object.values(err.fields).flat().join(" ") : (err as Error).message); }
  };
  const patch = (id: number, body: object) => api(`/users/${id}`, { method: "PATCH", body }).then(load);

  return (
    <>
      <h1>Utilisateurs &amp; audit</h1>
      {can() && (
        <>
          <div className="card table-wrap"><table>
            <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>2FA</th><th>État</th><th></th></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td>
                <td>{u.totp_enabled ? <span className="tag">Activée</span> : <span className="tag warn">Non</span>}</td>
                <td>{!u.active ? <span className="tag danger">Désactivé</span> : u.locked_until && new Date(u.locked_until) > new Date() ? <span className="tag warn">Bloqué</span> : <span className="tag">Actif</span>}</td>
                <td className="chips">{u.role !== "SUPER_ADMIN" && <>
                  <button className="chip" onClick={() => patch(u.id, { active: !u.active })}>{u.active ? "Désactiver" : "Réactiver"}</button>
                  <button className="chip" onClick={() => patch(u.id, { unlock: true })}>Débloquer</button></>}
                </td></tr>
            ))}</tbody>
          </table></div>
          <form className="card stack" onSubmit={create} style={{ maxWidth: 640 }}>
            <h2>Ajouter un utilisateur</h2>
            <div className="grid">
              <label>Nom<input name="name" required /></label>
              <label>E-mail<input name="email" type="email" required /></label>
              <label>Rôle<select name="role">{app?.mode === "TICKETS" ? <><option value="GERANT">Gestionnaire des tickets</option><option value="AUDITEUR">Auditeur (lecture seule)</option></> : <><option value="CAISSIER">Caissier / vendeur</option><option value="GERANT">Gérant</option><option value="COMPTABLE">Comptable</option><option value="ACHATS">Responsable achats</option><option value="AUDITEUR">Auditeur (lecture seule)</option></>}</select></label>
              <label>Mot de passe provisoire (12+ car., maj., chiffres)<input name="password" type="password" minLength={12} required autoComplete="new-password" /></label>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn primary">Créer</button>
          </form>
        </>
      )}
      <div className="card stack">
        <h2>Journal d'audit</h2>
        <p className="lab" style={{ margin: 0 }}>Non modifiable · qui, quoi, quand, adresse IP</p>
        <div className="table-wrap"><table>
          <thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Objet</th><th>IP</th></tr></thead>
          <tbody>{logs.data.map((l: any) => (
            <tr key={l.id}><td>{new Date(l.created_at).toLocaleString("fr-FR")}</td><td>{l.user?.name ?? "—"}</td>
              <td><span className={l.action.includes("failed") ? "tag danger" : "tag"}>{l.action}</span></td><td>{l.entity} {l.entity_id ?? ""}</td><td>{l.ip}</td></tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}
