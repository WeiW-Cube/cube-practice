import React, { useEffect, useRef } from "react";
import { CubePlayer } from "./Cube.jsx";
import { sampleFormulas } from "./cube-data.mjs";
import { FormulaDetail, FormulaEditor, FormulaList, FormulaReview } from "./Formula.jsx";
import { Records } from "./Records.jsx";
import { AlbumPreview } from "./PhotoAlbum.jsx";
import { Timer, useLocalValue } from "./Timer.jsx";

const nav = [
  ["formulas", "公式库"], ["timer", "计时器"], ["cube", "3D 魔方"], ["records", "参赛记录"],
];

export default function Workbench({ route }) {
  const [view, id, action] = route;
  const [overrides, setOverrides, saved] = useLocalValue("formulas", {});
  const [favorites, setFavorites] = useLocalValue("favorites", []);
  const [progress, updateProgress] = useLocalValue("formula-progress", {});
  const [history, setHistory] = useLocalValue("practice", []);
  const main = useRef(null);
  const path = route.join("/");
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, [path]);
  const items = [...sampleFormulas.map((f) => overrides[f.id] ?? f),
    ...Object.values(overrides).filter((f) => !sampleFormulas.some((s) => s.id === f.id))];
  const item = items.find((entry) => entry.id === id);
  function save(next) {
    setOverrides((previous) => ({ ...previous, [next.id]: next }));
    window.location.hash = `#/formulas/${next.id}`;
  }
  function favorite() {
    setFavorites((prior) => prior.includes(id) ? prior.filter((val) => val !== id) : [...prior, id]);
  }
  function setProgress(id, status) {
    updateProgress((previous) => {
      const next = { ...previous };
      if (status) next[id] = status;
      else delete next[id];
      return next;
    });
  }

  return <div className={view === "records" ? "workbench workbench-records" : "workbench"}>
    <header className="topbar wrap">
      <a className="wordmark" href="#/" aria-label="魔方练习室，回首页">魔方练习室</a>
      <nav className="tools-nav" aria-label="练习工具">
        {nav.map(([route, name]) => <a href={`#/${route}`} key={route} aria-current={view === route || (view === "review" && route === "formulas") ? "page" : undefined}>{name}</a>)}
      </nav>
    </header>
    <main className="tool-main wrap" tabIndex="-1" ref={main} key={path}>
      {view === "formulas" ? <>
        {!saved && <p className="error" role="alert">此浏览器禁止保存公式，关闭页面后本次修改会丢失。</p>}
        {!id ? <FormulaList items={items} favorites={favorites} history={history} setHistory={setHistory} progress={progress} />
          : id === "new" || (action === "edit" && item) ? <FormulaEditor item={item} save={save} />
          : <FormulaDetail item={item} favorite={favorites.includes(id)} onFavorite={favorite} progress={progress[id]} setProgress={(status) => setProgress(id, status)} />}
      </> : view === "review" ? <FormulaReview items={items} progress={progress} setProgress={setProgress} />
      : view === "timer" ? <>
        <div className="title-row"><div><h1>计时器</h1><p>触屏或空格键，开始和停止。</p></div></div>
        <Timer history={history} setHistory={setHistory} />
      </> : view === "cube" ? <>
        <div className="title-row"><div><h1>3D 魔方</h1><p>转一下，换个角度看。</p></div></div>
        <div className="cube-layout"><CubePlayer free /></div>
      </> : view === "records" ? (id === "album-preview" ? <AlbumPreview /> : <Records />)
        : <><h1>找不到这个页面</h1><a href="#/">回首页</a></>}
    </main>
  </div>;
}
