// Client HTTP : session Laravel Sanctum (cookie httpOnly) + jeton CSRF XSRF-TOKEN.
const readCookie = (name: string) => decodeURIComponent(document.cookie.split("; ").find((c) => c.startsWith(name + "="))?.split("=")[1] ?? "");

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string[]>) {
    super(message);
  }
}

let csrfReady: Promise<void> | null = null;
const ensureCsrf = () => (csrfReady ??= fetch("/sanctum/csrf-cookie", { credentials: "same-origin" }).then(() => undefined));

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const method = opts.method ?? (opts.body || opts.form ? "POST" : "GET");
  if (method !== "GET") await ensureCsrf();
  const headers: Record<string, string> = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" };
  if (method !== "GET") headers["X-XSRF-TOKEN"] = readCookie("XSRF-TOKEN");
  if (opts.body) headers["Content-Type"] = "application/json";
  const res = await fetch(`/api${path}`, { method, headers, credentials: "same-origin", body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined) });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (res.status === 419) csrfReady = null; // jeton expiré : on le redemandera
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/login") && !path.startsWith("/agent")) window.dispatchEvent(new Event("session-expired"));
    throw new ApiError(res.status, data.message ?? data.error ?? "Erreur", data.errors);
  }
  return data as T;
}

export const fcfa = (n: number) => `${new Intl.NumberFormat("fr-FR").format(n || 0)} FCFA`;

export const RUBRIQUES = { DEJEUNER: "Déjeuner", PETIT_DEJEUNER: "Petit-déj.", DEGUE: "Dégué" } as const;
export const TRAITEUR = { PAUSE_CAFE: "Pause café", DEJEUNER: "Déjeuner", FORFAIT: "Forfait", COCKTAIL: "Cocktail" } as const;
export const CATEGORIES = { ACHAT_JOUR: "Achat jour", ACHAT_TRAITEUR: "Achat traiteur", ACHAT_EXTRA: "Achat extra", EXTRA_SERVICE: "Extra service", LOYER: "Loyer", PRET: "Prêt", SALAIRE: "Salaire" } as const;
export const METHODS = { ESPECES: "Espèces", ORANGE_MONEY: "Orange Money", WAVE: "Wave", CARTE: "Carte", VIREMENT: "Virement", CREDIT: "Crédit client" } as const;
