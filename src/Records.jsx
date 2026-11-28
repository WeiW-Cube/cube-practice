import React, { useState } from "react";
import { attemptText, parseAttempts, roundSummary } from "./cube-data.mjs";
import { useLocalValue } from "./Timer.jsx";

const events = ["三阶", "二阶", "四阶", "五阶", "六阶", "七阶", "三阶单手", "三阶盲拧", "四阶盲拧", "五阶盲拧", "魔表", "五魔方", "金字塔", "斜转", "Square-1", "其他计时项目"];
const formats = { Ao5: "五次平均", Mo3: "三次平均", Best: "取单次最佳" };
// Keep the storage keys stable so existing results stay with each athlete.
const athleteNames = {
  A: { zh: "魏微深", en: "Wei Weishen" },
  B: { zh: "魏微明", en: "Wei Weiming" },
};
function groupBy(data, field) {
  const groups = new Map();
  for (const item of data) {
    const key = field(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

export function Records() {
  const [athlete, select] = useState("A");
  const [records, setRecords, saved] = useLocalValue("competition", []);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const empty = { competition: "", date: "", event: "三阶", round: "第一轮", format: "Ao5", attempts: "" };
  const visible = records.filter((r) => r.athlete === athlete).sort((a, b) => b.date.localeCompare(a.date));
  const grouped = groupBy(visible, (r) => `${r.date}\n${r.competition}`);

  function submit(e) {
    e.preventDefault();
    try {
      const competition = form.competition.trim();
      const round = form.round.trim();
      if (!competition || !round) throw new Error("请填写比赛和轮次。");
      const attempts = parseAttempts(form.attempts);
      if (form.format === "Mo3" && attempts.length > 3) throw new Error("三次平均最多录入三次。");
      if (visible.some((r) => r.id !== form.id && r.competition === competition && r.date === form.date
        && r.event === form.event && r.round === round)) throw new Error("已有同一轮记录，请编辑原记录。");
      const record = { ...form, athlete, id: form.id ?? crypto.randomUUID(), attempts, competition, round };
      setRecords((list) => [...list.filter((x) => x.id !== record.id), record]);
      setForm(null);
      setError("");
    } catch (err) { setError(err.message); }
  }
  function update(key, value) { setForm((last) => ({ ...last, [key]: value })); }
  function choose(key) { select(key); setForm(null); setError(""); }
  function edit(record) { setForm({ ...record, attempts: record.attempts.map(attemptText).join("，") }); setError(""); }

  return <>
    <div className="title-row">
      <div><h1>参赛记录</h1><p>成绩仅存在此浏览器，不会上传。</p></div>
      <button className="button primary" onClick={() => { setForm(empty); setError(""); }}>记一场</button>
    </div>
    <div className="row filters" role="group" aria-label="选择运动员">
      {Object.entries(athleteNames).map(([key, name]) => <button className="pill athlete-pill" key={key} type="button"
        aria-pressed={athlete === key} onClick={() => choose(key)}>
        <span>{name.zh}</span><span className="athlete-en" lang="en">{name.en}</span>
      </button>)}
    </div>
    {!saved && <p className="error" role="alert">本浏览器无法保存，关闭页面后记录会丢失。</p>}
    {form && <form className="panel form-grid" onSubmit={submit} aria-label="轮次成绩录入">
      <label className="field">比赛<input className="input" value={form.competition} maxLength={80} required onChange={(e) => update("competition", e.target.value)} /></label>
      <label className="field">日期<input className="input" type="date" value={form.date} required onChange={(e) => update("date", e.target.value)} /></label>
      <label className="field">项目<select className="input" value={form.event} onChange={(e) => update("event", e.target.value)}>{events.map((event) => <option key={event}>{event}</option>)}</select></label>
      <label className="field">轮次<input className="input" value={form.round} maxLength={32} required onChange={(e) => update("round", e.target.value)} /></label>
      <label className="field wide">赛制<select className="input" value={form.format} onChange={(e) => update("format", e.target.value)}>
        {Object.entries(formats).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label className="field wide">按出场顺序填成绩<input className="input" value={form.attempts} maxLength={100} required
        placeholder="15.42，14.88，DNF，16.01，15.09+2" onChange={(e) => update("attempts", e.target.value)} /></label>
      <div className="row wide">
        <button className="button primary" type="submit">保存成绩</button>
        <button className="button" type="button" onClick={() => { setForm(null); setError(""); }}>取消</button>
        {form.id && <button className="button error" type="button" onClick={() => {
          if (window.confirm("删除这轮成绩？")) { setRecords((list) => list.filter((r) => r.id !== form.id)); setForm(null); }
        }}>删除这轮</button>}
      </div>
      {error && <p className="error wide" role="alert">{error}</p>}
    </form>}
    <section className="records" aria-label={`${athleteNames[athlete].zh}的参赛记录`}>
      {visible.length === 0 && <div className="panel muted">还没有参赛记录。</div>}
      {[...grouped].map(([key, rounds]) => <article className="panel record-group" key={key}>
        <div className="record-title"><h2>{rounds[0].competition}</h2><time dateTime={rounds[0].date}>{rounds[0].date}</time></div>
        {[...groupBy(rounds, (r) => r.event)].map(([event, eventRounds]) => <section className="record-event" key={event}>
          <h3>{event}</h3>
          {eventRounds.map((r) => {
            const { bestText, avgText } = roundSummary(r.attempts, r.format);
            return <div className="record-round" key={r.id}>
              <div className="record-title"><strong>{r.round} · {formats[r.format]}</strong>
                <button className="button" type="button" onClick={() => edit(r)}>编辑本轮</button></div>
              <ol className="attempts" aria-label="各次成绩">{r.attempts.map((attempt, i) => <li key={i}>{attemptText(attempt)}</li>)}</ol>
              <p className="muted">单次最佳 {bestText}{r.format !== "Best" && ` · 平均 ${avgText ?? "待补齐"}`}</p>
            </div>;
          })}
        </section>)}
      </article>)}
    </section>
  </>;
}
