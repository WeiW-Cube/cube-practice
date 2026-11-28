import React, { lazy, Suspense, useEffect, useState } from "react";
import { Cover } from "./Cover.jsx";
import { resolveFeaturedRoute } from "./featured-quotes.mjs";
import "./tools.css";

const FeaturedQuotePage = lazy(() => import("./FeaturedQuotes.jsx"));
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
  if (match) return <Suspense fallback={<main><p className="sr-only" role="status">正在打开名言</p></main>}>
    <FeaturedQuotePage key={route.join("/")} match={match} />
  </Suspense>;
  return route.length ? <Suspense fallback={<main className="workbench"><p className="sr-only" role="status">正在打开练习室</p></main>}>
    <Workbench route={route} />
  </Suspense> : <Cover />;
}
