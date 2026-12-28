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
];

const ROLE_LABEL: Record<Role, string> = { SUPER_ADMIN: "Propriétaire", GERANT: "Gérant", COMPTABLE: "Comptable", CAISSIER: "Caissier", ACHATS: "Achats", AUDITEUR: "Auditeur" };
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export default function Layout() {
  const { me, can, setMe } = useAuth();
  const logout = async () => {
    await api("/logout", { method: "POST" }).catch(() => {});
    setMe(null);
  };
  const links = LINKS.filter(([, , , roles]) => can(...roles));
  return (
    <div className="shell">
      <nav className="side" aria-label="Navigation principale">
        <div className="brand">
          <div className="logo" aria-hidden="true">MR</div>
          <div><b>Mon Restaurant</b><small>Restaurant &amp; cantine</small></div>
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
