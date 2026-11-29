import React, { lazy, Suspense, useEffect, useState } from "react";
import { Cover } from "./Cover.jsx";
import FeaturedQuotePage from "./FeaturedQuotes.jsx";
import { resolveFeaturedRoute } from "./featured-quotes.mjs";
import "./tools.css";

const Workbench = lazy(() => import("./Workbench.jsx"));
const currentRoute = () => window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);

export function App() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    function sync() { setRoute(currentRoute()); window.scrollTo(0, 0); }
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const match = resolveFeaturedRoute(route);
  if (!route.length || match?.page === "daily") return <Cover />;
  if (match) return <FeaturedQuotePage key={route.join("/")} match={match} />;
  return <Suspense fallback={<main className="workbench"><p className="sr-only" role="status">正在打开练习室</p></main>}>
    <Workbench route={route} />
  </Suspense>;
}
