import React, { useRef, useState } from "react";
import { attemptText, parseAttempts, roundSummary } from "./cube-data.mjs";
import { albumKey, athleteNames, averageFormat, emptyArchive, events, formats, httpsLink, isMeetingDate, makeBackup, maxAttempts, meetingKey, mergeArchive, parseBackup, personalBests, readArchive, recordsCsv } from "./record-data.mjs";
import { PhotoAlbum } from "./PhotoAlbum.jsx";
import { useLocalValue } from "./Timer.jsx";
import published from "./data/published-results.json";

const pendingMarks = new Set(published.pendingMarkIds);

function groupBy(data, field) {
  const groups = new Map();
  for (const item of data) {
    const key = field(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function Backup({ archive, updateArchive }) {
  const input = useRef(null);
  const [candidate, setCandidate] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  async function openFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCandidate(null);
    setNotice("");
    setError("");
    try {
      if (file.size > 2_000_000) throw new Error("请选择 2 MB 以内的备份。");
      setCandidate(parseBackup(await file.text()));
    } catch (err) {
      setError(err instanceof SyntaxError ? "无法读取这个 JSON 文件。" : err.message);
    }
  }
  const merged = candidate && mergeArchive(archive, candidate);
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format();
  return <details className="panel feature-panel">
    <summary>备份与恢复</summary>
    <p className="muted">JSON 可恢复赛事日期、成绩和奖状索引，不含照片。CSV 用于查看成绩。</p>
    <div className="row">
      <button className="button" onClick={() => download(`魔方参赛备份-${date}.json`, JSON.stringify(makeBackup(archive), null, 2), "application/json")}>导出 JSON</button>
      <button className="button" onClick={() => download(`魔方参赛成绩-${date}.csv`, recordsCsv(archive.records), "text/csv;charset=utf-8")}>导出 CSV</button>
      <button className="button" onClick={() => input.current.click()}>导入 JSON</button>
      <input hidden ref={input} type="file" accept=".json,application/json" onChange={openFile} aria-label="选择备份文件" />
    </div>
    {merged && <div className="stack">
      <p>将添加 {merged.records.length - archive.records.length} 条成绩、{(merged.meetings?.length ?? 0) - (archive.meetings?.length ?? 0)} 条赛事日期、{merged.awards.length - archive.awards.length} 张奖状索引。重复项保留现有记录。</p>
      <div className="row">
        <button className="button primary" onClick={() => {
          updateArchive((current) => mergeArchive(readArchive(current), candidate));
          setCandidate(null);
          setNotice("已合并到此浏览器。");
        }}>确认合并</button>
        <button className="button" onClick={() => setCandidate(null)}>取消</button>
      </div>
    </div>}
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </details>;
}

function PersonalBests({ records }) {
  const results = personalBests(records);
  return <details className="panel feature-panel" open>
    <summary>个人最佳</summary>
    {!results.size && <p className="muted">录入正式比赛成绩后显示。</p>}
    {results.size > 0 && <div className="feature-grid">
      {[...results].map(([event, stats]) => <article className="summary-card" key={event}>
        <h3>{event}</h3>
        <p>最佳单次 <strong>{stats.best?.text ?? "—"}</strong></p>
        {Object.entries(stats.averages).map(([format, avg]) => <p key={format}>{formats[format]}最佳 <strong>{avg.text}</strong></p>)}
        <details className="recent"><summary>近期轮次</summary>
          <ul>{stats.recent.map(({ record, bestText, avgText }) => <li key={record.id}>
            {record.date ? <time dateTime={record.date}>{record.date}</time> : "日期待补"} · {record.competition} · {record.round} · {bestText}{avgText && ` / ${avgText}`}
          </li>)}</ul>
        </details>
      </article>)}
    </div>}
  </details>;
}

function Awards({ meeting, rounds, awards, saveAward, removeAward }) {
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const eventOptions = [...new Set([...rounds.map((r) => r.event), ...awards.map((award) => award.event).filter(Boolean)])];
  function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = data.get("title").trim();
    const filename = data.get("filename").trim();
    try {
      if (!title || !filename) throw new Error("请填写奖项和原件文件名。");
      const url = httpsLink(data.get("url"));
      saveAward({ ...meeting, id: form.id ?? crypto.randomUUID(), title, filename, url, event: data.get("event") });
      setForm(null);
      setError("");
    } catch (err) { setError(err.message); }
  }
  return <details className="award-list">
    <summary>奖状 · {awards.length}</summary>
    <ul>{awards.map((award) => <li key={award.id}>
      <strong>{award.title}</strong>{award.event && ` · ${award.event}`}
      <p className="muted">{award.filename}</p>
      <div className="row">
        {award.url && <a className="button" href={award.url} target="_blank" rel="noreferrer">查看原件</a>}
        <button className="button" onClick={() => { setForm(award); setError(""); }}>编辑奖状</button>
      </div>
    </li>)}</ul>
    {!form && <button className="button" onClick={() => { setForm({ event: "", title: "", filename: "", url: "" }); setError(""); }}>登记奖状</button>}
    {form && <form key={form.id ?? "new"} className="form-grid" aria-label="奖状登记" onSubmit={submit}>
      <label className="field">奖项<input className="input" name="title" required maxLength={80} defaultValue={form.title} /></label>
      <label className="field">项目<select className="input" name="event" defaultValue={form.event}>
        <option value="">整场比赛</option>{eventOptions.map((event) => <option key={event}>{event}</option>)}
      </select></label>
      <label className="field wide">原件文件名<input className="input" name="filename" required maxLength={180} defaultValue={form.filename} /></label>
      <label className="field wide">私有文件链接（选填）<input className="input" name="url" type="url" maxLength={2048} defaultValue={form.url} /></label>
      <p className="muted wide">原件存在家庭私有文件夹。JSON 备份包含这里填写的文件名和链接。</p>
      <div className="row wide">
        <button className="button primary" type="submit">保存奖状索引</button>
        <button className="button" type="button" onClick={() => { setForm(null); setError(""); }}>取消</button>
        {form.id && <button className="button" type="button" onClick={() => {
          if (window.confirm("移除这张奖状的索引？")) { removeAward(form.id); setForm(null); setError(""); }
        }}>移除索引</button>}
      </div>
      {error && <p className="error wide" role="alert">{error}</p>}
    </form>}
  </details>;
}

export function Records() {
  const [athlete, select] = useState("A");
  const [showPublic, setShowPublic] = useState(true);
  const [stored, updateArchive, saved] = useLocalValue("competition", emptyArchive);
  const archive = readArchive(stored);
  const { awards } = archive;
  const results = showPublic ? published : archive;
  const [form, setForm] = useState(null);
  const [dateForm, setDateForm] = useState(false);
  const [error, setError] = useState("");
  const empty = { competition: "", date: "", event: "三阶", round: "第一轮", format: "Ao5", attempts: "", official: "" };
  const visible = results.records.filter((r) => r.athlete === athlete).sort((a, b) => b.date.localeCompare(a.date));
  const visibleAwards = awards.filter((r) => r.athlete === athlete);
  const dateEntries = (results.meetings ?? []).filter((r) => r.athlete === athlete);
  const meetings = new Map([...visible, ...(showPublic ? [] : visibleAwards), ...dateEntries].map((entry) => {
    const { athlete, date, competition, endDate = "" } = entry;
    return [meetingKey(entry), { athlete, date, competition, endDate }];
  }));
  const grouped = groupBy(visible, meetingKey);
  const groupedAwards = groupBy(visibleAwards, meetingKey);

  function saveAward(award) {
    updateArchive((stored) => {
      const archive = readArchive(stored);
      const existing = archive.awards.some((entry) => entry.id === award.id);
      return { ...archive, awards: existing ? archive.awards.map((entry) => entry.id === award.id ? award : entry) : [...archive.awards, award] };
    });
  }
  function removeAward(id) {
    updateArchive((stored) => {
      const archive = readArchive(stored);
      return { ...archive, awards: archive.awards.filter((award) => award.id !== id) };
    });
  }
  function removeRecord(id) {
    updateArchive((stored) => {
      const archive = readArchive(stored);
      return { ...archive, records: archive.records.filter((record) => record.id !== id) };
    });
  }

  function submit(e) {
    e.preventDefault();
    try {
      const competition = form.competition.trim();
      const round = form.round.trim();
      const date = new FormData(e.currentTarget).get("date");
      if (!competition || !round) throw new Error("请填写比赛和轮次。");
      if (!isMeetingDate(date)) throw new Error("请选择有效的比赛日期。");
      const attempts = parseAttempts(form.attempts, maxAttempts(form.format));
      if (visible.some((r) => r.id !== form.id && r.competition === competition && r.date === date
        && r.event === form.event && r.round === round)) throw new Error("已有同一轮记录，请编辑原记录。");
      const official = httpsLink(form.official ?? "");
      const record = { ...form, athlete, id: form.id ?? crypto.randomUUID(), attempts, competition, date, round, official };
      updateArchive((stored) => {
        const archive = readArchive(stored);
        const prior = archive.records.find((r) => r.id === record.id);
        const records = [...archive.records.filter((r) => r.id !== record.id), record];
        const wasLastRound = prior && !records.some((r) => meetingKey(r) === meetingKey(prior));
        const awards = wasLastRound ? archive.awards.map((award) => meetingKey(award) === meetingKey(prior)
          ? { ...award, date: record.date, competition: record.competition } : award) : archive.awards;
        return { ...archive, records, awards };
      });
      setForm(null);
      setError("");
    } catch (err) { setError(err.message); }
  }
  function update(key, value) { setForm((last) => ({ ...last, [key]: value })); }
  function clearForms() { setForm(null); setDateForm(false); setError(""); }
  function choose(key) { select(key); clearForms(); }
  function chooseScope(isPublic) { setShowPublic(isPublic); clearForms(); }
  function edit(record) { setForm({ ...record, attempts: record.attempts.map(attemptText).join("，") }); setError(""); }
  function saveDate(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      const competition = data.get("competition").trim();
      const date = data.get("date");
      const endDate = data.get("endDate");
      if (!competition || !isMeetingDate(date) || (endDate && (!isMeetingDate(endDate) || endDate < date))) {
        throw new Error("请填写比赛名称和有效日期。");
      }
      const meeting = { id: crypto.randomUUID(), athlete, competition, date, endDate, official: httpsLink(data.get("official")) };
      updateArchive((stored) => {
        const current = readArchive(stored);
        return { ...current, meetings: [...(current.meetings ?? []).filter((r) => meetingKey(r) !== meetingKey(meeting)), meeting] };
      });
      setDateForm(false);
      setError("");
    } catch (err) { setError(err.message); }
  }

  return <>
    <div className="title-row">
      <div><h1>参赛记录</h1><p>官方成绩公开；个人录入、照片和奖状仅在此浏览器保存。</p></div>
      {!showPublic && <div className="row">
        <button className="button" onClick={() => { setDateForm(true); setForm(null); setError(""); }}>先记日期</button>
        <button className="button primary" onClick={() => { setForm(empty); setDateForm(false); setError(""); }}>记成绩</button>
      </div>}
    </div>
    <div className="row filters" role="group" aria-label="成绩范围">
      <button className="pill" type="button" aria-pressed={showPublic} onClick={() => chooseScope(true)}>官方成绩</button>
      <button className="pill" type="button" aria-pressed={!showPublic} onClick={() => chooseScope(false)}>我的记录</button>
    </div>
    <div className="row filters" role="group" aria-label="选择运动员">
      {Object.entries(athleteNames).map(([key, name]) => <button className="pill athlete-pill" key={key} type="button"
        aria-pressed={athlete === key} onClick={() => choose(key)}>
        <span>{name.zh}</span><span className="athlete-en" lang="en">{name.en}</span>
      </button>)}
    </div>
    {!saved && <p className="error" role="alert">本浏览器无法保存个人记录，关闭页面后本地修改会丢失。</p>}
    {dateForm && <form className="panel form-grid" onSubmit={saveDate} aria-label="登记赛事日期">
      <label className="field wide">比赛<input className="input" name="competition" required maxLength={80} /></label>
      <label className="field">开始日期<input className="input" type="date" name="date" required /></label>
      <label className="field">结束日期（选填）<input className="input" type="date" name="endDate" /></label>
      <label className="field wide">来源链接（选填）<input className="input" type="url" name="official" maxLength={2048} /></label>
      <div className="row wide">
        <button className="button primary" type="submit">保存日期</button>
        <button className="button" type="button" onClick={() => { setDateForm(false); setError(""); }}>取消</button>
      </div>
      {error && <p className="error wide" role="alert">{error}</p>}
    </form>}
    {form && <form key={form.id ?? "new"} className="panel form-grid" onSubmit={submit} aria-label="轮次成绩录入">
      <label className="field">比赛<input className="input" value={form.competition} maxLength={80} required onChange={(e) => update("competition", e.target.value)} /></label>
      <label className="field">日期<input className="input" type="date" name="date" defaultValue={form.date} required /></label>
      <label className="field">项目<select className="input" value={form.event} onChange={(e) => update("event", e.target.value)}>{events.map((event) => <option key={event}>{event}</option>)}</select></label>
      <label className="field">轮次<input className="input" value={form.round} maxLength={32} required onChange={(e) => update("round", e.target.value)} /></label>
      <label className="field wide">赛制<select className="input" value={form.format} onChange={(e) => update("format", e.target.value)}>
        {Object.entries(formats).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label className="field wide">按出场顺序填成绩<input className="input" value={form.attempts} maxLength={160} required
        placeholder="15.42，14.88，DNF，16.01，15.09+2" onChange={(e) => update("attempts", e.target.value)} /></label>
      <label className="field wide">官方成绩链接（选填）<input className="input" type="url" maxLength={2048}
        value={form.official ?? ""} onChange={(e) => update("official", e.target.value)} /></label>
      <div className="row wide">
        <button className="button primary" type="submit">保存成绩</button>
        <button className="button" type="button" onClick={() => { setForm(null); setError(""); }}>取消</button>
        {form.id && <button className="button error" type="button" onClick={() => {
          if (window.confirm("删除这轮成绩？")) { removeRecord(form.id); setForm(null); }
        }}>删除这轮</button>}
      </div>
      {error && <p className="error wide" role="alert">{error}</p>}
    </form>}
    <section className="records" aria-label={`${athleteNames[athlete].zh}的${showPublic ? "官方成绩" : "个人记录"}`}>
      {!!meetings.size && <details className="panel feature-panel timeline">
        <summary>参赛时间线 · {meetings.size} 场</summary>
        <ol>{[...meetings.entries()].sort(([, a], [, b]) => b.date.localeCompare(a.date)).map(([key, meeting]) =>
          <li key={key}><time dateTime={meeting.date || undefined}>{meeting.date || "日期待补"}</time>
            {meeting.endDate && meeting.endDate !== meeting.date && <> 至 <time dateTime={meeting.endDate}>{meeting.endDate}</time></>}
            <span>{meeting.competition}</span></li>)}</ol>
      </details>}
      <PersonalBests records={visible} />
      {meetings.size === 0 && <div className="panel muted">还没有参赛记录。</div>}
      {[...meetings].sort(([, a], [, b]) => b.date.localeCompare(a.date)).map(([key, meeting]) => {
        const rounds = grouped.get(key) ?? [];
        const sources = [...new Set(rounds.map((round) => round.source).filter(Boolean))];
        const links = [...new Set([...rounds.map((round) => round.official), dateEntries.find((entry) => meetingKey(entry) === key)?.official].filter(Boolean))];
        return <article className="panel record-group" key={key}>
        <div className="record-title"><h2>{meeting.competition}</h2>{meeting.date ? <span><time dateTime={meeting.date}>{meeting.date}</time>
          {meeting.endDate && meeting.endDate !== meeting.date && <> 至 <time dateTime={meeting.endDate}>{meeting.endDate}</time></>}</span> : <span className="muted">日期待补</span>}</div>
        {!!(links.length || sources.length) && <div className="row official-links">{sources.map((source) => <span key={source}>{source}</span>)}{links.map((link, index) => <a href={link} key={link} target="_blank" rel="noreferrer">赛事来源{links.length > 1 && ` ${index + 1}`}</a>)}</div>}
        {!showPublic && !rounds.length && <button type="button" className="button" onClick={() => {
          setForm({ ...empty, competition: meeting.competition, date: meeting.date }); setDateForm(false); setError("");
          requestAnimationFrame(() => document.querySelector('form[aria-label="轮次成绩录入"]')?.scrollIntoView({ block: "nearest" }));
        }}>补录成绩</button>}
        {[...groupBy(rounds, (r) => r.event)].map(([event, eventRounds]) => <section className="record-event" key={event}>
          <h3>{event}</h3>
          {eventRounds.map((r) => {
            const { bestText, avgText } = roundSummary(r.attempts, r.format);
            return <div className="record-round" key={r.id}>
              <div className="record-title"><strong>{r.round} · {formats[r.format]}</strong>
                {!showPublic && <button className="button" type="button" onClick={() => edit(r)}>编辑本轮</button>}</div>
              <ol className="attempts" aria-label="各次成绩">{r.attempts.map((attempt, i) => <li key={i}>{attemptText(attempt)}</li>)}</ol>
              <p className="muted">单次最佳 {bestText}{r.singleMark && <sup className="record-mark">{r.singleMark}</sup>}
                {averageFormat(r.format) && <> · 平均 {avgText ?? "待补齐"}{r.averageMark && <sup className="record-mark">{r.averageMark}</sup>}</>}
                {r.matchScore && ` · 比分 ${r.matchScore}`}
                {showPublic && pendingMarks.has(r.id) && " · 上标待核"}</p>
            </div>;
          })}
        </section>)}
        <PhotoAlbum storageKey={albumKey(meeting)} />
        <Awards meeting={meeting} rounds={rounds} awards={groupedAwards.get(key) ?? []} saveAward={saveAward} removeAward={removeAward} />
      </article>; })}
      {!showPublic && <Backup archive={archive} updateArchive={updateArchive} />}
    </section>
  </>;
}
