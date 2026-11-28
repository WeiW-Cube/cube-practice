import React, { useState } from "react";
import { CaseDiagram, CubePlayer, validateFormula } from "./Cube.jsx";
import { Timer } from "./Timer.jsx";
import { groups, normalizeMoves, zbGroups } from "./cube-data.mjs";

export function FormulaList({ items, favorites, history, setHistory, progress }) {
  const [group, setGroup] = useState("入门");
  const [subgroup, setSubgroup] = useState("全部");
  const [search, setSearch] = useState("");
  const term = normalizeMoves(search).toLowerCase();
  const matching = items.filter((item) => {
    if (!term && group === "ZB" && !(subgroup === "全部" ? zbGroups.includes(item.group) : item.group === subgroup)) return false;
    if (!term && !["收藏", "ZB", "待练", "已掌握"].includes(group) && item.group !== group) return false;
    if (group === "收藏" && !favorites.includes(item.id)) return false;
    if (group === "待练" && progress[item.id] !== "practice") return false;
    if (group === "已掌握" && progress[item.id] !== "known") return false;
    return !term || `${item.name} ${item.group} ${item.code ?? ""} ${item.moves.join(" ")}`.toLowerCase().includes(term);
  });
  return <>
    <div className="title-row">
      <div><h1>三阶公式库</h1><p>一眼认图，点开就练。</p></div>
      <div className="row"><a className="button" href="#/formulas/new">新增公式</a><a className="button primary" href="#/review">练 3 题</a></div>
    </div>
    <div className="tools-grid">
      <section className="panel">
        <h2>看图找公式</h2>
        <label><span className="sr-only">搜索公式</span><input className="input" type="search" placeholder="搜名称、编号或动作"
          value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <div className="row filters" role="group" aria-label="公式分类">
          {[...groups.filter((g) => !zbGroups.includes(g)), "ZB", "收藏", "待练", "已掌握"].map((g) =>
            <button className="pill" type="button" key={g} aria-pressed={group === g}
              onClick={() => { setGroup(g); setSearch(""); setSubgroup("全部"); }}>{g}</button>)}
        </div>
        {group === "ZB" && !term && <div className="row zb-filters" role="group" aria-label="ZB 公式分类">
          {["全部", ...zbGroups].map((g) => <button className="pill" key={g} type="button" aria-pressed={subgroup === g}
            onClick={() => setSubgroup(g)}>{g}</button>)}
          <span className="muted">精选例题</span>
        </div>}
        {group === "收藏" && <p className="muted favorites-note">收藏仅保存在此浏览器。</p>}
        {matching.length ? <div className="formula-grid">
          {matching.map((item) => <a className="formula-card" href={`#/formulas/${item.id}`} key={item.id}>
            <CaseDiagram item={item} />
            <span className="case-caption">{item.name}</span>
            {item.code && <small>{item.code}</small>}
            <code>{item.moves[0]}</code>
          </a>)}
        </div> : <p className="muted">{group === "收藏" && !term ? "还没有收藏。" : "没有找到公式。"}</p>}
      </section>
      <aside className="stack">
        <Timer compact history={history} setHistory={setHistory} />
        <a className="panel tool-tile cube-tile" href="#/cube"><h2>3D 魔方</h2><p className="tile-note">拖动试一试</p></a>
        <a className="panel tool-tile" href="#/records"><h2>参赛记录</h2></a>
      </aside>
    </div>
  </>;
}

export function FormulaDetail({ item, favorite, onFavorite, progress, setProgress }) {
  const [index, setIndex] = useState(0);
  const [notice, setNotice] = useState("");
  if (!item) return <><h1>没找到这个公式</h1><a href="#/formulas">返回公式库</a></>;
  const algorithm = item.moves[index] ?? item.moves[0];
  async function copy() {
    try {
      await navigator.clipboard.writeText(algorithm);
      setNotice("已复制");
    } catch { setNotice("复制没成功，可直接选中公式。"); }
  }
  return <>
    <div className="title-row">
      <div><p className="muted">三阶 / {item.group}{item.code && item.code !== item.group ? ` · ${item.code}` : ""}</p><h1>{item.name}</h1></div>
      <a className="button" href="#/formulas">返回公式库</a>
    </div>
    <div className="cube-layout"><CubePlayer algorithm={algorithm} /></div>
    <div className="row detail-actions">
      {item.moves.length > 1 && <label className="row">公式版本<select className="input auto-width" value={index}
        onChange={(e) => { setIndex(+e.target.value); setNotice(""); }}>
        {item.moves.map((move, i) => <option key={move} value={i}>版本 {i + 1}</option>)}
      </select></label>}
      <button className="button" type="button" onClick={copy}>复制公式</button>
      <button className="button" type="button" aria-pressed={favorite} onClick={onFavorite}>{favorite ? "取消收藏" : "收藏"}</button>
      <button className="button" type="button" aria-pressed={progress === "practice"} onClick={() => setProgress(progress === "practice" ? "" : "practice")}>待练</button>
      <button className="button" type="button" aria-pressed={progress === "known"} onClick={() => setProgress(progress === "known" ? "" : "known")}>已掌握</button>
      <a className="button" href={`#/formulas/${item.id}/edit`}>编辑</a>
      {item.source && <a className="button" href={item.source} target="_blank" rel="noreferrer">公式来源</a>}
      <span role="status">{notice}</span>
    </div>
  </>;
}

function randomQuestions(items, progress) {
  const pool = items.filter((item) => progress[item.id] === "practice");
  for (let index = pool.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [pool[index], pool[other]] = [pool[other], pool[index]];
  }
  return pool.slice(0, 3);
}

export function FormulaReview({ items, progress, setProgress }) {
  const [questions, setQuestions] = useState(() => randomQuestions(items, progress));
  const [index, setIndex] = useState(0);
  const [revealed, reveal] = useState(false);
  const item = questions[index];
  function advance(status) {
    setProgress(item.id, status);
    setIndex(index + 1);
    reveal(false);
  }
  return <>
    <div className="title-row"><h1>公式复习</h1><a className="button" href="#/formulas">返回公式库</a></div>
    <section className="panel review-panel stack" aria-label="复习题">
      {!questions.length ? <p className="muted">先在公式详情里标记「待练」。</p> : !item ? <>
        <h2>完成 {questions.length} 题</h2>
        <button className="button primary" type="button" onClick={() => {
          setQuestions(randomQuestions(items, progress));
          setIndex(0);
          reveal(false);
        }}>再练一组</button>
      </> : <>
        <p className="muted" role="status">第 {index + 1} / {questions.length} 题</p>
        <CaseDiagram item={item} />
        {revealed ? <>
          <h2>{item.name}</h2>
          <code className="move-line">{item.moves[0]}</code>
          <div className="row">
            <button className="button" type="button" onClick={() => advance("practice")}>继续待练</button>
            <button className="button primary" type="button" onClick={() => advance("known")}>已掌握</button>
          </div>
        </> : <button className="button primary" type="button" onClick={() => reveal(true)}>看公式</button>}
      </>}
    </section>
  </>;
}

export function FormulaEditor({ item, save }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      const name = data.get("name").trim();
      if (!name) throw new Error("请给公式起个名字。");
      const lines = data.get("moves").split(/\r?\n/).filter((line) => line.trim());
      if (!lines.length || lines.length > 8) throw new Error("请输入 1–8 条公式，每行一条。");
      const moves = [...new Set(await Promise.all(lines.map(validateFormula)))];
      save({ ...item, id: item?.id ?? crypto.randomUUID(), name, group: data.get("group"), code: data.get("code").trim(), moves });
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }
  return <>
    <div className="title-row"><h1>{item ? "编辑公式" : "新增公式"}</h1><a className="button" href={item ? `#/formulas/${item.id}` : "#/formulas"}>取消</a></div>
    <form className="panel form-grid" onSubmit={submit}>
      <label className="field">名称<input className="input" name="name" defaultValue={item?.name} required maxLength={36} /></label>
      <label className="field">分类<select className="input" name="group" defaultValue={item?.group ?? "入门"}>
        {groups.map((g) => <option key={g}>{g}</option>)}
      </select></label>
      <label className="field wide">编号（选填）<input className="input" name="code" defaultValue={item?.code} maxLength={36} /></label>
      <label className="field wide">公式<textarea className="input" name="moves" required rows={4} defaultValue={item?.moves.join("\n")}
        placeholder={"R U R' U'\n备选公式另起一行"} maxLength={2000} /></label>
      <div className="row wide"><button className="button primary" disabled={saving} type="submit">保存</button><span className="muted">仅存于此浏览器</span></div>
      {error && <p className="error wide" role="alert">{error}</p>}
    </form>
  </>;
}
