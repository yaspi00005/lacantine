import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { api, ApiError, CATEGORIES, fcfa, METHODS } from "../api";
import { useAuth } from "../auth";

type Cat = keyof typeof CATEGORIES;
const STATUS_TAG: Record<string, string> = { BROUILLON: "", SOUMISE: "warn", VALIDEE: "", PAYEE: "", REJETEE: "danger", ANNULEE: "danger" };
const STATUS_LABEL: Record<string, string> = { BROUILLON: "Brouillon", SOUMISE: "Soumise", VALIDEE: "Validée", PAYEE: "Payée", REJETEE: "Rejetée", ANNULEE: "Annulée" };

export default function Depenses() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [cat, setCat] = useState<Cat | "">("");
  const [list, setList] = useState<any>({ data: [] });
  const load = () => api(`/expenses?category=${cat}`).then(setList);
  useEffect(() => { load(); }, [cat]);

  const act = async (id: number, status: string) => {
    const reason = ["REJETEE", "ANNULEE"].includes(status) ? prompt("Motif (obligatoire) :") : null;
    if (["REJETEE", "ANNULEE"].includes(status) && !reason) return;
    await api(`/expenses/${id}/status`, { body: { status, reason } }).catch((e) => alert(e.message));
    load();
  };
  const cats = (Object.keys(CATEGORIES) as Cat[]).filter((c) => can("COMPTABLE") || !["LOYER", "PRET", "SALAIRE"].includes(c));

  return (
    <>
      <div className="row"><h1>Dépenses</h1>{can("ACHATS", "GERANT", "COMPTABLE") && <button className="btn primary" onClick={() => setParams({ new: "1" })}>+ Dépense</button>}</div>
      {params.get("new") && <NewExpense cats={cats} onDone={() => { setParams({}); load(); }} />}
      <div className="chips">
        <button className="chip" aria-pressed={cat === ""} onClick={() => setCat("")}>Toutes</button>
        {cats.map((c) => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{CATEGORIES[c]}</button>)}
      </div>
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Catégorie</th><th>Fournisseur</th><th>Montant</th><th>Statut</th><th>Reçu</th><th>Actions</th></tr></thead>
          <tbody>{list.data.map((e: any) => (
            <tr key={e.id}>
              <td>{new Date(e.spent_on).toLocaleDateString("fr-FR")}</td><td>{CATEGORIES[e.category as Cat]}</td>
              <td>{e.supplier}{e.event && <div className="lab">{e.event.number}</div>}</td><td><strong>{fcfa(e.amount)}</strong></td>
              <td><span className={`tag ${STATUS_TAG[e.status]}`}>{STATUS_LABEL[e.status]}</span></td>
              <td>{e.has_receipt ? <a href={`/api/expenses/${e.id}/receipt`}>Voir</a> : "—"}</td>
              <td className="chips">
                {e.status === "BROUILLON" && <button className="chip" onClick={() => act(e.id, "SOUMISE")}>Soumettre</button>}
                {e.status === "SOUMISE" && can("GERANT", "COMPTABLE") && <><button className="chip" onClick={() => act(e.id, "VALIDEE")}>Valider</button><button className="chip" onClick={() => act(e.id, "REJETEE")}>Rejeter</button></>}
                {e.status === "VALIDEE" && <button className="chip" onClick={() => act(e.id, "PAYEE")}>Marquer payée</button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

function NewExpense({ cats, onDone }: { cats: Cat[]; onDone: () => void }) {
  const [category, setCategory] = useState<Cat>("ACHAT_JOUR");
  const [method, setMethod] = useState("ESPECES");
  const [events, setEvents] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { if (["ACHAT_TRAITEUR", "EXTRA_SERVICE"].includes(category)) api("/events?status=CONFIRME").then((r) => setEvents(r.data)).catch(() => {}); }, [category]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;
    const form = new FormData(e.currentTarget);
    form.set("category", category);
    form.set("method", method);
    form.set("submit", submitter.value === "submit" ? "1" : "0");
    if (!(form.get("receipt") as File)?.size) form.delete("receipt");
    if (!form.get("event_id")) form.delete("event_id");
    try { await api("/expenses", { form }); onDone(); }
    catch (err) { setError(err instanceof ApiError && err.fields ? Object.values(err.fields).flat().join(" ") : (err as Error).message); }
  };

  return (
    <form className="card stack" onSubmit={submit} style={{ maxWidth: 640 }}>
      <h2>Nouvelle dépense</h2>
      <div className="chips">{cats.map((c) => <button type="button" key={c} className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>{CATEGORIES[c]}</button>)}</div>
      <label>Fournisseur / bénéficiaire<input name="supplier" required maxLength={150} /></label>
      <div className="grid">
        <label>Montant (FCFA)<input name="amount" inputMode="numeric" pattern="[0-9]+" required /></label>
        <label>Date<input name="spent_on" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></label>
      </div>
      {["ACHAT_TRAITEUR", "EXTRA_SERVICE"].includes(category) && (
        <label>Prestation traiteur liée{category === "ACHAT_TRAITEUR" && " (obligatoire)"}
          <select name="event_id" required={category === "ACHAT_TRAITEUR"}><option value="">— Aucune —</option>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.number} · {ev.client?.name}</option>)}</select>
        </label>
      )}
      <label>Articles / commentaire<textarea name="note" maxLength={1000} /></label>
      <h3>Mode de paiement</h3>
      <div className="chips">{(["ESPECES", "ORANGE_MONEY", "WAVE", "VIREMENT"] as const).map((m) => <button type="button" key={m} className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>{METHODS[m]}</button>)}</div>
      {method === "ESPECES" && <p className="lab" style={{ margin: 0 }}>Espèces : sort de la caisse du jour et compte dans l'écart de caisse.</p>}
      <label>Photographier le reçu (JPG, PNG, PDF · 5 Mo max)<input name="receipt" type="file" accept="image/*,application/pdf" capture="environment" style={{ paddingTop: 10 }} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row"><button className="btn" value="draft">Enregistrer en brouillon</button><button className="btn primary" value="submit">Soumettre</button></div>
    </form>
  );
}
