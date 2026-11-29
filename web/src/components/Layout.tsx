import { NavLink, Outlet } from "react-router-dom";
import { api } from "../api";
import { useAuth, type Role } from "../auth";

const LINKS: [string, string, Role[]][] = [
  ["/", "Tableau de bord", ["GERANT", "COMPTABLE", "AUDITEUR"]],
  ["/vente", "Ventes du jour", ["CAISSIER", "GERANT"]],
  ["/traiteur", "Traiteur", ["GERANT", "COMPTABLE", "AUDITEUR"]],
  ["/depenses", "Dépenses", ["ACHATS", "GERANT", "COMPTABLE", "AUDITEUR"]],
  ["/impayes", "Impayés & relances", ["GERANT", "COMPTABLE", "AUDITEUR"]],
  ["/menus", "Menus publics", ["GERANT"]],
  ["/admin", "Utilisateurs · Audit", ["AUDITEUR"]],
];

const ROLE_LABEL: Record<Role, string> = { SUPER_ADMIN: "Propriétaire", GERANT: "Gérant", COMPTABLE: "Comptable", CAISSIER: "Caissier", ACHATS: "Achats", AUDITEUR: "Auditeur" };

export default function Layout() {
  const { me, can, setMe } = useAuth();
  const logout = async () => {
    await api("/logout", { method: "POST" }).catch(() => {});
    setMe(null);
  };
  return (
    <div className="shell">
      <nav className="side" aria-label="Navigation principale">
        <div className="brand">Mon Restaurant</div>
        {LINKS.filter(([, , roles]) => can(...roles)).map(([to, label]) => (
          <NavLink key={to} to={to} end={to === "/"}>{label}</NavLink>
        ))}
        <div className="who">
          {me!.user.name} · {ROLE_LABEL[me!.user.role]}
          <br />
          {me!.user.totp_enabled ? "2FA activée" : "2FA non activée"} ·{" "}
          <button onClick={logout} style={{ background: "none", border: 0, color: "#fff", textDecoration: "underline", cursor: "pointer", padding: 0, font: "inherit" }}>Déconnexion</button>
        </div>
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
