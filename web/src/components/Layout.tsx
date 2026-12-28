import { NavLink, Outlet } from "react-router-dom";
import { api } from "../api";
import { useAuth, type Role } from "../auth";

type Badge = "unpaid" | "expenses" | "events";
// [section, chemin, libellé, rôles, icône (tracé SVG), pastille]
const LINKS: [string, string, string, Role[], string, Badge?][] = [
  ["PILOTAGE", "/", "Tableau de bord", ["GERANT", "COMPTABLE", "AUDITEUR"], "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z"],
  ["VENTES", "/vente", "Ventes du jour", ["CAISSIER", "GERANT"], "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"],
  ["VENTES", "/traiteur", "Traiteur", ["GERANT", "COMPTABLE", "AUDITEUR"], "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", "events"],
  ["VENTES", "/impayes", "Impayés & relances", ["GERANT", "COMPTABLE", "AUDITEUR"], "M6 17v-6a6 6 0 0112 0v6l2 2H4zM10 21h4", "unpaid"],
  ["DÉPENSES", "/depenses", "Achats & dépenses", ["ACHATS", "GERANT", "COMPTABLE", "AUDITEUR"], "M3 7h18v12H3zM3 7l3-3h12v3M16 13h2", "expenses"],
  ["CATALOGUE", "/menus", "Menus publics", ["GERANT"], "M5 4h14v16H5zM9 8h6M9 12h6M9 16h3"],
  ["ADMINISTRATION", "/admin", "Utilisateurs · Audit", ["AUDITEUR"], "M12 12a4 4 0 100-8 4 4 0 000 8zM4 20a8 8 0 0116 0"],
  ["ADMINISTRATION", "/parametres", "Paramètres", ["SUPER_ADMIN" as Role], "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"],
];
// Mode Tickets : seules ces entrées existent (le reste est fermé côté serveur).
const TICKETS_LINKS: typeof LINKS = [
  ["PILOTAGE", "/", "Tableau de bord", ["GERANT", "AUDITEUR"], LINKS[0][4]],
  ["PILOTAGE", "/releves", "Relevés de fin de mois", ["GERANT", "AUDITEUR"], "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"],
  ["TICKETS", "/agents", "Agents", ["GERANT", "AUDITEUR"], "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M17 11a3 3 0 100-6M22 21a6 6 0 00-5-5.9"],
  ["TICKETS", "/dotations", "Dotations mensuelles", ["GERANT", "AUDITEUR"], "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"],
  ["TICKETS", "/partenaires", "Restaurants partenaires", ["GERANT", "AUDITEUR"], "M4 11l8-7 8 7v9H4zM10 20v-6h4v6"],
  ...LINKS.filter(([sec]) => sec === "ADMINISTRATION"),
];
// Restaurant partenaire : uniquement la validation et ses repas.
const PARTNER_LINKS: typeof LINKS = [
  ["RESTAURANT", "/", "Valider un repas", ["PARTENAIRE"], "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2M18 14h2v2M14 18h2v2h4"],
  ["RESTAURANT", "/commandes", "Commandes", ["PARTENAIRE"], "M4 11h16M6 11a6 6 0 0112 0M3 15h18l-2 4H5z"],
  ["RESTAURANT", "/repas", "Mes repas", ["PARTENAIRE"], "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"],
];

const ROLE_LABEL: Record<Role, string> = { PARTENAIRE: "Restaurant partenaire", SUPER_ADMIN: "Propriétaire", GERANT: "Gérant", COMPTABLE: "Comptable", CAISSIER: "Caissier", ACHATS: "Achats", AUDITEUR: "Auditeur" };
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export default function Layout() {
  const { me, app, can, setMe } = useAuth();
  const tickets = app?.mode === "TICKETS";
  const logout = async () => {
    await api("/logout", { method: "POST" }).catch(() => {});
    setMe(null);
  };
  const links = (me?.user.role === "PARTENAIRE" ? PARTNER_LINKS : tickets ? TICKETS_LINKS : LINKS).filter(([, , , roles]) => can(...roles));
  return (
    <div className="shell">
      <nav className="side" aria-label="Navigation principale">
        <div className="brand">
          <div className="logo" aria-hidden="true">{initials(app?.name ?? "MR")}</div>
          <div><b>{app?.name}</b><small>{tickets ? "Tickets restaurant" : "Restaurant & cantine"}</small></div>
        </div>
        {links.map(([sec, to, label, , d, badge], i) => {
          const n = badge ? me?.badges?.[badge] : 0;
          return (
            <div key={to}>
              {sec !== links[i - 1]?.[0] && <div className="sec">{sec}</div>}
              <NavLink to={to} end={to === "/"}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
                <span className="lbl">{label}</span>
                {!!n && <span className="badge" aria-label={`${n} en attente`}>{n}</span>}
              </NavLink>
            </div>
          );
        })}
        <div className="who">
          <div className="avatar" aria-hidden="true">{initials(me!.user.name)}</div>
          <div>
            {me!.user.name}
            <small>{ROLE_LABEL[me!.user.role]} · {me!.user.totp_enabled ? "2FA active" : "2FA non activée"}</small>
            <small><button onClick={logout}>Déconnexion</button></small>
          </div>
        </div>
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
