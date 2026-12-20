export const BASE_PATH = "/systeme-leveling";

export function withBase(href: string): string {
  const normalized = href.startsWith("/") ? href : `/${href}`;
  if (normalized === "/") return `${BASE_PATH}/`;
  return `${BASE_PATH}${normalized.replace(/\/$/, "")}/`;
}

export function stripBase(pathname: string): string {
  const path = pathname.split("?")[0];
  if (path === BASE_PATH || path === `${BASE_PATH}/`) return "/";
  const stripped = path.startsWith(`${BASE_PATH}/`) ? path.slice(BASE_PATH.length) : path;
  return stripped.replace(/\/$/, "") || "/";
}

export type ViewId = "accueil" | "budget" | "projets" | "portefeuille" | "perso" | "reglages";

export const ROUTES: { href: string; label: string; view: ViewId }[] = [
  { href: "/", label: "Accueil", view: "accueil" },
  { href: "/budget", label: "Budget", view: "budget" },
  { href: "/projets", label: "Projets", view: "projets" },
  { href: "/portefeuille", label: "Portefeuille", view: "portefeuille" },
  { href: "/perso", label: "Perso", view: "perso" },
  { href: "/reglages", label: "Réglages", view: "reglages" },
];

/** Anciennes adresses de l'application : elles mènent à l'écran le plus proche. */
const ALIASES: Record<string, ViewId> = {
  "/quetes": "accueil",
  "/argent": "budget",
  "/rapport": "budget",
  "/crypto": "portefeuille",
  "/versements": "portefeuille",
  "/vinted": "accueil",
};

export function viewFromPath(path: string): ViewId {
  const clean = path.split("?")[0].replace(/\/$/, "") || "/";
  return ROUTES.find((route) => route.href === clean)?.view ?? ALIASES[clean] ?? "accueil";
}

export function hrefForView(view: ViewId): string {
  return ROUTES.find((route) => route.view === view)?.href ?? "/";
}

export function titleForView(view: ViewId): string {
  return ROUTES.find((route) => route.view === view)?.label ?? "Mes Finances";
}
