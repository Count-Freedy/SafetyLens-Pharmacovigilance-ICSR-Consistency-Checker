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

export function useHashRoute(): [AppRoute, (route: AppRoute) => void] {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? parseHashRoute(window.location.hash) : "overview"
  );

  useEffect(() => {
    const sync = () => {
      const next = parseHashRoute(window.location.hash);
      setRoute(next);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  return [route, navigateTo];
}
