import { useEffect, useState } from "react";

export type AppRoute = "overview" | "workbench" | "how-it-works" | "sandbox" | "about";

const ROUTE_HASH_MAP: Record<AppRoute, string> = {
  overview: "#/",
  workbench: "#/workbench",
  "how-it-works": "#/how-it-works",
  sandbox: "#/sandbox",
  about: "#/about",
};

export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#\/?/, "").split("?")[0].trim().toLowerCase();
  if (cleaned === "workbench" || cleaned === "studio") return "workbench";
  if (cleaned === "how-it-works" || cleaned === "guide") return "how-it-works";
  if (cleaned === "sandbox" || cleaned === "try") return "sandbox";
  if (cleaned === "about" || cleaned === "developer") return "about";
  return "overview";
}

export function parseCaseParam(hash: string): string | null {
  const qIdx = hash.indexOf("?");
  if (qIdx === -1) return null;
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  const cid = params.get("case")?.trim();
  return cid || null;
}

export function getCaseDeepLink(caseId: string): string {
  const origin = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";
  return `${origin}#/workbench?case=${encodeURIComponent(caseId)}`;
}

export function routeToHash(route: AppRoute): string {
  return ROUTE_HASH_MAP[route];
}

export function navigateTo(route: AppRoute): void {
  const target = routeToHash(route);
  if (window.location.hash !== target) {
    window.location.hash = target;
  } else {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }
}

export function useHashRoute(): [AppRoute, (route: AppRoute) => void, string | null] {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? parseHashRoute(window.location.hash) : "overview"
  );
  const [caseParam, setCaseParam] = useState<string | null>(() =>
    typeof window !== "undefined" ? parseCaseParam(window.location.hash) : null
  );

  useEffect(() => {
    const sync = () => {
      const next = parseHashRoute(window.location.hash);
      setRoute(next);
      setCaseParam(parseCaseParam(window.location.hash));
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  return [route, navigateTo, caseParam];
}
