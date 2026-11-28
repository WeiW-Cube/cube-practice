import React, { lazy, Suspense, useEffect, useState } from "react";
import { Cover } from "./Cover.jsx";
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
  return route.length ? <Suspense fallback={<main className="workbench"><p className="sr-only" role="status">正在打开练习室</p></main>}>
    <Workbench route={route} />
  </Suspense> : <Cover />;
}
