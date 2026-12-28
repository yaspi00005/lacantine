import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fcfa } from "../api";
import { useAuth } from "../auth";

/** Accueil du mode Tickets (phase 1) : rappel des règles ; agents, dotations et partenaires arrivent en phase 2. */
export default function TicketsHome() {
  const { me, can } = useAuth();
  const [s, setS] = useState<any>(null);
  useEffect(() => { if (can("SUPER_ADMIN")) api("/settings").then(setS); }, []);
  const t = s?.tickets;
  return (
    <>
      <div><div className="lab">Tickets restaurant</div><h1 style={{ marginTop: 2 }}>Bonjour {me!.user.name.split(" ")[0]}</h1></div>
      {t && (
        <div className="grid">
          <div className="card dark"><span className="lab">Valeur d'un ticket</span><div className="num" style={{ fontSize: 34 }}>{fcfa(t.ticket_value).replace(" FCFA", "")} <span className="unit">FCFA</span></div></div>
          <div className="card"><span className="lab">Dotation mensuelle</span><div className="num">{t.monthly_allocation} <span className="unit">tickets / agent</span></div><div className="lab" style={{ marginTop: 8 }}>soit {fcfa(t.ticket_value * t.monthly_allocation)} par agent</div></div>
          <div className="card"><span className="lab">Fin de mois</span><div className="num" style={{ fontSize: 22 }}>{t.leftover === "REPORT" ? "Report du reste" : "Expiration du reste"}</div><div className="lab" style={{ marginTop: 8 }}>Cession {t.transfer_allowed ? "autorisée" : "non autorisée"}</div></div>
        </div>
      )}
      <div className="card stack">
        <h2>Prochaines étapes</h2>
        <p className="lab" style={{ margin: 0 }}>Les agents, les dotations mensuelles, les restaurants partenaires, la validation des repas par PIN et le relevé de fin de mois arrivent dans la prochaine version.</p>
        {can("SUPER_ADMIN") && <div className="row" style={{ justifyContent: "flex-start" }}><Link className="btn" to="/parametres">Modifier les règles</Link><Link className="btn" to="/admin">Inviter un gestionnaire</Link></div>}
      </div>
    </>
  );
}
