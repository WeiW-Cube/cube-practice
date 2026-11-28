import React, { useCallback, useEffect, useRef, useState } from "react";
import { timeText } from "./cube-data.mjs";

export function useLocalValue(key, fallback) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(`cube-preview:${key}`);
      return stored === null ? fallback : JSON.parse(stored) ?? fallback;
    } catch { return fallback; }
  });
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    try { localStorage.setItem(`cube-preview:${key}`, JSON.stringify(value)); setSaved(true); }
    catch { setSaved(false); }
  }, [key, value]);
  return [value, setValue, saved];
}

function practiceScramble() {
  const faces = ["U", "D", "R", "L", "F", "B"];
  const suffixes = ["", "'", "2"];
  const moves = [];
  let axis = -1;
  while (moves.length < 20) {
    const faceIndex = Math.floor(Math.random() * faces.length);
    if (Math.floor(faceIndex / 2) === axis) continue;
    axis = Math.floor(faceIndex / 2);
    moves.push(faces[faceIndex] + suffixes[Math.floor(Math.random() * suffixes.length)]);
  }
  return moves.join(" ");
}

export function Timer({ compact = false, history, setHistory }) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [scramble, setScramble] = useState(practiceScramble);
  const start = useRef(null);
  const timerButton = useRef(null);
  const toggle = useCallback(() => {
    const now = performance.now();
    if (start.current === null) {
      start.current = now;
      setElapsed(0);
      setRunning(true);
    } else {
      const final = Math.floor((now - start.current) / 10);
      start.current = null;
      setElapsed(final);
      setRunning(false);
      setHistory((items) => [final, ...items].slice(0, 50));
    }
  }, [setHistory]);

  useEffect(() => {
    if (!running) return;
    let frame;
    function update(now) {
      if (start.current === null) return;
      setElapsed(Math.max(0, Math.floor((now - start.current) / 10)));
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  useEffect(() => {
    if (compact) return;
    function onKey(event) {
      if (event.code !== "Space" || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target !== timerButton.current
        && (target.isContentEditable || target.closest("input,textarea,select,button,a"))) return;
      event.preventDefault();
      if (!event.repeat) toggle();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact, toggle]);

  const pad = (
    <button ref={timerButton} type="button" className={`timer-pad ${running ? "timer-running" : ""}`}
      aria-label={running ? "停止计时" : "开始计时"} aria-keyshortcuts={compact ? undefined : "Space"}
      onClick={toggle}>
      <span className="timer-number" aria-hidden="true">{timeText(elapsed)}</span>
      <span className="timer-label">{running ? "触碰停止" : "触碰开始"}</span>
    </button>
  );

  if (compact) return <section className="panel quick-timer"><h2>快速计时</h2>{pad}</section>;
  return (
    <div className="stack">
      <div className="panel"><div className="row"><button className="button" disabled={running} type="button" onClick={() => setScramble(practiceScramble())}>换个打乱</button><code>{scramble}</code></div></div>
      <section className="panel timer-panel">
        {pad}
        <p className="sr-only" role="status">{running ? "计时中" : elapsed ? `本次 ${timeText(elapsed)} 秒` : "等待开始"}</p>
      </section>
      <section className="panel">
        <h2>练习记录</h2>
        {history.length ? <>
          <p className="practice-best">本机最近 {history.length} 次最佳 <strong>{timeText(Math.min(...history))}</strong></p>
          <ol className="practice-list">{history.map((val, i) => <li key={i}>{timeText(val)}</li>)}</ol>
        </>
          : <p className="muted">还没有练习成绩。</p>}
      </section>
    </div>
  );
}
