import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";

export type Role = "SUPER_ADMIN" | "GERANT" | "COMPTABLE" | "CAISSIER" | "ACHATS" | "AUDITEUR" | "PARTENAIRE";
export type AppInfo = { configured: boolean; mode: "RESTAURANT" | "TICKETS" | null; name: string };
export type Me = { user: { id: number; name: string; email: string; role: Role; totp_enabled: boolean; partner?: { id: number; name: string } | null }; mfa_setup_required: boolean; badges?: { unpaid: number; expenses: number; events: number } | null };

const Ctx = createContext<{ me: Me | null; app: AppInfo | null; loading: boolean; setMe: (m: Me | null) => void; can: (...r: Role[]) => boolean }>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [app, setApp] = useState<AppInfo | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    // Installation non configurée : l'assistant de première utilisation s'affiche à la place de la connexion.
    api<AppInfo>("/setup").then((a) => {
      setApp(a);
      return a.configured ? api<Me>("/me").then(setMe).catch(() => setMe(null)) : undefined;
    }).catch(() => setApp({ configured: true, mode: "RESTAURANT", name: "Mon Restaurant" })).finally(() => setLoading(false));
    const onExpired = () => setMe(null);
    window.addEventListener("session-expired", onExpired);
    return () => window.removeEventListener("session-expired", onExpired);
  }, []);
  // L'interface masque ce qui n'est pas autorisé ; le serveur vérifie toujours les droits.
  const can = (...roles: Role[]) => !!me && (me.user.role === "SUPER_ADMIN" || roles.includes(me.user.role));
  return <Ctx.Provider value={{ me, app, loading, setMe, can }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
