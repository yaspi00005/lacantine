import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";

export default function Parametres() {
  const [s, setS] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api("/settings").then(setS); }, []);
  if (!s) return <p className="lab">Chargement…</p>;
  const t = s.tickets;
  const set = (k: string, v: any) => setS({ ...s, [k]: v });
  const setT = (k: string, v: any) => setS({ ...s, tickets: { ...t, [k]: v } });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(""); setError("");
    try {
      setS(await api("/settings", { method: "PUT", body: { org_name: s.name, city: s.city, phone: s.phone, ...(t ? { ...t, ticket_value: Number(t.ticket_value), monthly_allocation: Number(t.monthly_allocation) } : {}) } }));
      setMsg("Paramètres enregistrés.");
    } catch (err) {
      const f = err instanceof ApiError ? err.fields : undefined;
      setError(f ? Object.values(f)[0][0] : (err as Error).message);
    }
  };

  return (
    <>
      <div><h1>Paramètres</h1><p className="lab" style={{ margin: 0 }}>Mode de l'installation : <strong>{s.mode === "TICKETS" ? "Tickets restaurant" : "Restaurant"}</strong> (définitif)</p></div>
      <form onSubmit={save} className="card stack" style={{ maxWidth: 640, gap: 16 }}>
        {msg && <p className="tag" role="status">{msg}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <h2>Structure</h2>
        <label>Nom<input required maxLength={120} value={s.name} onChange={(e) => set("name", e.target.value)} /></label>
        <label>Ville<input value={s.city} onChange={(e) => set("city", e.target.value)} /></label>
        <label>Téléphone<input type="tel" value={s.phone} onChange={(e) => set("phone", e.target.value)} /></label>
        {t && (
          <>
            <h2 style={{ marginTop: 8 }}>Règles des tickets</h2>
            <label>Valeur d'un ticket (FCFA)<input type="number" min={100} required value={t.ticket_value} onChange={(e) => setT("ticket_value", e.target.value)} /></label>
            <label>Tickets par agent et par mois<input type="number" min={1} max={100} required value={t.monthly_allocation} onChange={(e) => setT("monthly_allocation", e.target.value)} /></label>
            <label>Tickets non utilisés en fin de mois
              <select value={t.leftover} onChange={(e) => setT("leftover", e.target.value)}><option value="EXPIRE">Ils expirent</option><option value="REPORT">Ils sont reportés</option></select>
            </label>
            <label style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={t.transfer_allowed} onChange={(e) => setT("transfer_allowed", e.target.checked)} />Cession de tickets entre collègues autorisée</label>
            <p className="lab" style={{ margin: 0 }}>Une nouvelle valeur s'applique aux prochaines dotations, pas aux tickets déjà distribués.</p>
          </>
        )}
        <div><button className="btn primary">Enregistrer</button></div>
      </form>
    </>
  );
}
