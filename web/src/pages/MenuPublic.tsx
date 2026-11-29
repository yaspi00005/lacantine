import { useEffect, useState } from "react";
import { api, fcfa } from "../api";

type Item = { id: number; name: string; description?: string; allergens?: string; price: number; section: string; sold_out: boolean; kind: string };

/** Page publique, sans connexion : monrestaurant.com/menu */
export default function MenuPublic() {
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<{ restaurant: string; date: string; items: Item[] } | null>(null);
  useEffect(() => {
    const d = new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
    api(`/public/menu?date=${d}`).then(setData).catch(() => setData(null));
  }, [offset]);

  const section = (key: string, title: string) => {
    const items = data?.items.filter((i) => i.section === key) ?? [];
    if (!items.length) return null;
    return (
      <section className="stack">
        <h3 className="lab" style={{ letterSpacing: ".05em" }}>{title}</h3>
        {items.map((i) => (
          <div key={i.id} className="row" style={{ alignItems: "flex-start", opacity: i.sold_out ? 0.6 : 1 }}>
            <div style={{ flex: 1 }}>
              <strong>{i.name}</strong>
              <div className="lab">{[i.kind === "RECURRENT" ? null : "Plat du jour", i.description].filter(Boolean).join(" · ")}</div>
              <div className="lab">{i.allergens ? `Allergène : ${i.allergens}` : "Sans allergène déclaré"}</div>
            </div>
            {i.sold_out ? <span className="tag warn">Épuisé</span> : <strong>{fcfa(i.price)}</strong>}
          </div>
        ))}
      </section>
    );
  };

  return (
    <div style={{ maxWidth: 680, margin: "0 auto", padding: 20 }} className="stack">
      <header className="row"><h2>{data?.restaurant ?? "Menu"}</h2><span className="lab">{location.host}/menu</span></header>
      <h1>Menu du {data ? new Date(data.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "jour"} · Déjeuner</h1>
      <div className="chips">
        <button className="chip" aria-pressed={offset === 0} onClick={() => setOffset(0)}>Aujourd'hui</button>
        <button className="chip" aria-pressed={offset === 1} onClick={() => setOffset(1)}>Demain</button>
      </div>
      <div className="card stack">
        {data && data.items.length === 0 && <p className="lab">Le menu de ce jour n'est pas encore publié.</p>}
        {section("PLATS", "PLATS")}
        {section("BOISSONS_DESSERTS", "BOISSONS ET DESSERTS")}
      </div>
      <p className="lab" style={{ textAlign: "center" }}>Scannez le QR code en salle pour retrouver ce menu.</p>
      <div className="row">
        <button className="btn" onClick={() => navigator.share?.({ url: location.href, title: "Menu du jour" })}>Partager</button>
        <a className="btn primary" href="mailto:contact@monrestaurant.com?subject=Demande%20de%20devis%20traiteur">Demander un devis traiteur</a>
      </div>
    </div>
  );
}
