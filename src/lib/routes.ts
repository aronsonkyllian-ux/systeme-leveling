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

export const ROUTES = [
  { href: "/", label: "Quêtes", group: "Joueur" },
  { href: "/principale", label: "Quête principale", group: "Joueur" },
  { href: "/sport", label: "Sport", group: "Entraînement" },
  { href: "/routine", label: "Routine", group: "Entraînement" },
  { href: "/podcast", label: "Podcast", group: "Entraînement" },
  { href: "/argent", label: "Argent", group: "Royaume" },
  { href: "/rapport", label: "Rapport", group: "Royaume" },
  { href: "/vinted", label: "Vinted", group: "Business" },
  { href: "/crypto", label: "Crypto", group: "Business" },
  { href: "/radar", label: "Radar", group: "Business" },
  { href: "/reglages", label: "Réglages", group: "Système" },
] as const;

export type ViewId =
  | "quetes"
  | "principale"
  | "sport"
  | "routine"
  | "podcast"
  | "argent"
  | "rapport"
  | "vinted"
  | "crypto"
  | "radar"
  | "reglages"
  | "inconnu";

const VIEW_BY_PATH: Record<string, ViewId> = {
  "/": "quetes",
  "/quetes": "quetes",
  "/principale": "principale",
  "/sport": "sport",
  "/routine": "routine",
  "/podcast": "podcast",
  "/lecture": "podcast",
  "/argent": "argent",
  "/rapport": "rapport",
  "/vinted": "vinted",
  "/crypto": "crypto",
  "/radar": "radar",
  "/reglages": "reglages",
};

export function viewFromPath(path: string): ViewId {
  const clean = path.split("?")[0].replace(/\/$/, "") || "/";
  return VIEW_BY_PATH[clean] ?? "inconnu";
}

export function titleForView(view: ViewId): string {
  const found = ROUTES.find((route) => viewFromPath(route.href) === view);
  return found?.label ?? "Système";
}
