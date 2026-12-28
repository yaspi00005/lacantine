import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { Qr, errMsg, n } from "./shared";

type Agent = { id: number; matricule: string | null; first_name: string; last_name: string; name: string; phone: string | null; department: string | null; active: boolean; has_pin: boolean; locked: boolean; balance: number };

export default function Agents() {
  const { can } = useAuth();
  const [list, setList] = useState<Agent[]>([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<number[]>([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [pins, setPins] = useState<any[] | null>(null);
  const [cards, setCards] = useState<any[] | null>(null);
  const [form, setForm] = useState(false);
  const load = () => api<Agent[]>(`/tickets/agents?q=${encodeURIComponent(q)}`).then(setList);
  useEffect(() => { load(); }, [q]);
  const manage = can("GERANT");
  const run = async (fn: () => Promise<void>) => { setMsg(""); setError(""); try { await fn(); } catch (e) { setError(errMsg(e)); } };

  const add = (e: FormEvent<HTMLFormElement>) => run(async () => {
    const fd = Object.fromEntries(new FormData(e.currentTarget));
    e.preventDefault();
    await api("/tickets/agents", { body: fd });
    setForm(false); setMsg("Agent ajouté."); load();
  });
  const importCsv = (file: File) => run(async () => {
    const fd = new FormData(); fd.append("file", file);
    const r = await api<any>("/tickets/agents/import", { form: fd });
    setMsg(`Import : ${r.created} ajouté(s), ${r.updated} mis à jour${r.errors.length ? `, ${r.errors.length} ligne(s) ignorée(s)` : ""}.`); load();
  });
  const genPins = () => run(async () => {
    if (!confirm(`Générer un nouveau PIN pour ${sel.length} agent(s) ? Les anciens PIN ne fonctionneront plus.`)) return;
    setPins(await api("/tickets/agents/pins", { body: { ids: sel } })); load();
  });
  const printCards = () => run(async () => setCards(await api("/tickets/agents/cards", { body: { ids: sel } })));
  const toggle = (a: Agent) => run(async () => { await api(`/tickets/agents/${a.id}`, { method: "PUT", body: { first_name: a.first_name, last_name: a.last_name, matricule: a.matricule, active: !a.active } }); load(); });
  const all = sel.length === list.length && list.length > 0;

  if (pins || cards) return (
    <div className="print-sheet">
      <div className="row no-print"><h1>{pins ? "PIN à remettre aux agents" : "Cartes agents"}</h1><div className="row"><button className="btn" onClick={() => window.print()}>Imprimer</button><button className="btn primary" onClick={() => { setPins(null); setCards(null); }}>Terminé</button></div></div>
      {pins && <p className="note no-print">Ces PIN ne seront plus jamais affichés. Imprimez-les ou notez-les, puis remettez-les à chaque agent en main propre.</p>}
      <div className="cards-grid">
        {(pins ?? cards)!.map((c: any) => (
          <div key={c.id} className="agent-card">
            {cards && <Qr value={c.qr} />}
            <div><strong>{c.name}</strong><br /><span className="lab">{c.matricule ?? ""} {c.department ? `· ${c.department}` : ""}</span>
              {pins && <div className="pin">PIN : <b>{c.pin}</b></div>}
              {cards && <div className="lab" style={{ marginTop: 6 }}>Ticket restaurant · à présenter au restaurant</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <div className="row">
        <div><h1>Agents</h1><p className="lab" style={{ margin: 0 }}>{list.filter((a) => a.active).length} actif(s) · chaque agent a un QR personnel et un PIN à 4 chiffres</p></div>
        {manage && <div className="row" style={{ gap: 10 }}>
          <label className="btn" style={{ flexDirection: "row" }}>Importer (CSV)<input type="file" accept=".csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} /></label>
          <button className="btn primary" onClick={() => setForm(!form)}>+ Agent</button>
        </div>}
      </div>
      {msg && <p className="tag" role="status" style={{ alignSelf: "flex-start" }}>{msg}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {form && (
        <form onSubmit={add} className="card" style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
          <label>Prénom<input name="first_name" required maxLength={80} /></label>
          <label>Nom<input name="last_name" required maxLength={80} /></label>
          <label>Matricule<input name="matricule" maxLength={40} /></label>
          <label>Téléphone<input name="phone" type="tel" maxLength={30} /></label>
          <label>Service<input name="department" maxLength={80} /></label>
          <div style={{ alignSelf: "end" }}><button className="btn primary">Enregistrer</button></div>
        </form>
      )}
      {manage && <p className="lab" style={{ margin: 0 }}>Import : fichier Excel enregistré en CSV, colonnes <code>matricule ; prénom ; nom ; téléphone ; service</code>. Un matricule existant est mis à jour.</p>}
      <div className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <input type="search" placeholder="Rechercher (nom, matricule)" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
          {manage && sel.length > 0 && <div className="row" style={{ gap: 10 }}><span className="lab">{sel.length} sélectionné(s)</span><button className="btn" onClick={printCards}>Imprimer les cartes QR</button><button className="btn" onClick={genPins}>Générer les PIN</button></div>}
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr>{manage && <th><input type="checkbox" aria-label="Tout sélectionner" checked={all} onChange={() => setSel(all ? [] : list.map((a) => a.id))} style={{ width: 18, minHeight: 18 }} /></th>}<th>Agent</th><th>Service</th><th>Solde</th><th>PIN</th><th>Statut</th>{manage && <th></th>}</tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} style={{ opacity: a.active ? 1 : 0.55 }}>
                  {manage && <td><input type="checkbox" aria-label={`Sélectionner ${a.name}`} checked={sel.includes(a.id)} onChange={() => setSel(sel.includes(a.id) ? sel.filter((i) => i !== a.id) : [...sel, a.id])} style={{ width: 18, minHeight: 18 }} /></td>}
                  <td><strong>{a.name}</strong><br /><span className="lab">{a.matricule ?? "—"}{a.phone ? ` · ${a.phone}` : ""}</span></td>
                  <td>{a.department ?? "—"}</td>
                  <td style={{ fontFamily: "var(--titre)", fontWeight: 700 }}>{n(a.balance)}</td>
                  <td>{a.locked ? <span className="tag danger">Bloqué</span> : a.has_pin ? <span className="tag">Défini</span> : <span className="tag warn">À générer</span>}</td>
                  <td>{a.active ? <span className="tag">Actif</span> : <span className="tag neutral">Désactivé</span>}</td>
                  {manage && <td><button className="link-btn" style={{ margin: 0, padding: 0 }} onClick={() => toggle(a)}>{a.active ? "Désactiver" : "Réactiver"}</button></td>}
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={7} className="lab">Aucun agent. Ajoutez-en ou importez un fichier.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
