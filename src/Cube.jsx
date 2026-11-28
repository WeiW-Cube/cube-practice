import React, { useEffect, useRef, useState } from "react";
import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import { TwistyPlayer } from "cubing/twisty";
import { normalizeMoves } from "./cube-data.mjs";

export async function validateFormula(text) {
  const normalized = normalizeMoves(text);
  if (!normalized || normalized.length > 240 || !/^(?:[ULFRBD]w?|[ulfrbdMESxyz])(?:2'?|')?(?:\s+(?:[ULFRBD]w?|[ulfrbdMESxyz])(?:2'?|')?)*$/.test(normalized)) {
    throw new Error("请输入空格分开的三阶转法，例如：R U R' U'。");
  }
  const alg = Alg.fromString(normalized);
  try { (await cube3x3x3.kpuzzle()).algToTransformation(alg); }
  catch { throw new Error("含有三阶不支持的转法。"); }
  return alg.toString();
}

function makePlayer(config) {
  const player = new TwistyPlayer({
    puzzle: "3x3x3", background: "none", controlPanel: "none",
    hintFacelets: "none", ...config,
  });
  player.timestamp = "start";
  return player;
}

export function CaseDiagram({ item }) {
  const host = useRef(null);
  useEffect(() => {
    const player = makePlayer({
      alg: item.moves[0], experimentalSetupAnchor: "end",
      visualization: "experimental-2D-LL",
      ...(item.group === "OLL" ? { experimentalStickering: "OLL" }
        : ["PLL", "ZBLL"].includes(item.group) ? { experimentalStickering: "LL" } : { visualization: "2D" }),
    });
    const target = host.current;
    target.append(player);
    return () => player.remove();
  }, [item]);
  return <div className="case-stage" ref={host} aria-hidden="true" />;
}

export function CubePlayer({ algorithm = "", free = false }) {
  const host = useRef(null);
  const active = useRef(null);
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState("3D");
  const [loading, setLoading] = useState("loading");

  useEffect(() => {
    setLoading("loading");
    const player = makePlayer({
      alg: algorithm, visualization: mode,
      experimentalSetupAnchor: free ? "start" : "end",
      experimentalDragInput: "auto", experimentalMovePressInput: free ? "basic" : "none",
    });
    active.current = player;
    const target = host.current;
    target.append(player);
    let cancelled = false;
    const timeout = mode === "3D" ? window.setTimeout(() => setLoading("slow"), 8000) : null;
    let retry;
    let checks = 0;
    async function checkCanvases() {
      if (cancelled) return;
      try {
        const canvases = await player.experimentalCurrentCanvases();
        if (cancelled) return;
        if (canvases.some((canvas) => canvas.isConnected && canvas.width > 0 && canvas.height > 0)) {
          window.clearTimeout(timeout);
          setLoading("ready");
        } else if (++checks < 160) {
          // The library initially returns an empty list while creating its 3D scene.
          retry = window.setTimeout(checkCanvases, 250);
        }
      } catch {
        if (!cancelled) { window.clearTimeout(timeout); setLoading("slow"); }
      }
    }
    if (mode === "3D") retry = window.setTimeout(checkCanvases, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      window.clearTimeout(retry);
      player.pause();
      player.remove();
      active.current = null;
    };
  }, [algorithm, free, mode]);

  function reset() {
    const player = active.current;
    if (!player) return;
    player.pause();
    if (free) player.alg = "";
    player.jumpToStart({ flash: false });
    setNotice("已复位");
  }

  return (
    <>
      <div className="cube-stage">
        <div ref={host} aria-label="魔方演示" />
        <p role="status">{mode === "2D" ? "展开图"
          : loading === "ready" ? "拖动魔方查看角度"
            : loading === "slow" ? "加载较慢，可以先看展开图。" : "正在加载魔方…"}</p>
      </div>
      <div className="panel stack">
        <div>
          <h2>{free ? "自己转一转" : "跟着公式转"}</h2>
          {free && <p className="muted">拖动画面，点按钮转面。</p>}
        </div>
        {free ? <div className="row" role="group" aria-label="转动魔方层">
          {["U", "D", "R", "L", "F", "B", "U'", "D'", "R'", "L'", "F'", "B'"].map((move) => (
            <button className="pill" type="button" key={move} aria-label={`转动 ${move}`}
              onClick={() => { active.current?.experimentalAddMove(move); setNotice(`已转动 ${move}`); }}>{move}</button>
          ))}
        </div> : <>
          <code className="move-line">{algorithm}</code>
          <div className="row">
            <button className="button primary" onClick={() => { active.current?.jumpToStart({ flash: false }); active.current?.play(); setNotice("播放中"); }}>播放公式</button>
            <button className="button" onClick={() => { active.current?.controller.animationController.play({ untilBoundary: "move", autoSkipToOtherEndIfStartingAtBoundary: false }); setNotice("单步播放"); }}>下一步</button>
            <button className="button" onClick={() => { active.current?.pause(); setNotice("已暂停"); }}>暂停</button>
          </div>
        </>}
        <div className="row">
          <button className="button" onClick={reset}>复位</button>
          <button className="button" onClick={() => { setMode(mode === "3D" ? "2D" : "3D"); setNotice(""); }}>{mode === "3D" ? "看展开图" : "看 3D"}</button>
        </div>
        <p className="notice" role="status">{notice}</p>
      </div>
    </>
  );
}
