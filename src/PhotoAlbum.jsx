import React, { useEffect, useId, useRef, useState } from "react";
import { addPhotos, photoLimit, readPhotos, removePhoto } from "./album-data.mjs";

function AlbumImage({ photo }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(photo.blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo.blob]);
  return url && <img src={url} alt={photo.name} draggable="false" />;
}

export function FlipBook({ photos }) {
  const [page, setPage] = useState(0);
  const [direction, setDirection] = useState("");
  const start = useRef(null);
  const pageIndex = Math.min(page, photos.length - 1);
  const photo = photos[pageIndex];
  function flip(step) {
    setDirection(step > 0 ? "forward" : "back");
    setPage(Math.min(photos.length - 1, Math.max(0, pageIndex + step)));
  }
  function keyDown(e) {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      flip(e.key === "ArrowRight" ? 1 : -1);
    }
  }
  if (!photo) return null;
  return <div className="photo-book" role="region" aria-label="翻页相册" onKeyDown={keyDown}>
    <div className="book-stage" tabIndex={0} aria-label="照片；可左右滑动或使用方向键"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        start.current = [e.pointerId, e.clientX, e.clientY];
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerUp={(e) => {
        if (start.current?.[0] !== e.pointerId) return;
        const dx = e.clientX - start.current[1];
        const dy = e.clientY - start.current[2];
        start.current = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) flip(dx < 0 ? 1 : -1);
      }}
      onLostPointerCapture={() => { start.current = null; }}>
      <figure key={photo.id} className={`book-leaf ${direction}`}>
        {photo.blob ? <AlbumImage photo={photo} /> : photo.art}
      </figure>
    </div>
    <div className="book-controls">
      <button className="button" type="button" aria-label="上一页" disabled={pageIndex === 0} onClick={() => flip(-1)}>←</button>
      <span aria-live="polite" className="book-counter">{pageIndex + 1} / {photos.length}</span>
      <button className="button" type="button" aria-label="下一页" disabled={pageIndex >= photos.length - 1} onClick={() => flip(1)}>→</button>
    </div>
  </div>;
}

const demoPages = [
  { name: "赛前热身", background: "#143777", colors: ["#ffcb53", "#49d6b3", "#f17d59"] },
  { name: "赛场瞬间", background: "#234eaa", colors: ["#a6b6ff", "#f77da4", "#6ee5df"] },
  { name: "颁奖时刻", background: "#493177", colors: ["#ffcc64", "#ff9a7e", "#fcefaf"] },
].map(({ name, background, colors }, id) => ({
  id, art: <svg viewBox="0 0 640 400" role="img" aria-label={`示意图：${name}`}>
    <rect width="640" height="400" fill={background} />
    <circle cx="492" cy="148" r="107" fill={colors[0]} opacity=".3" />
    <path fill="#091833" opacity=".48" d="M0 300 640 248v152H0z" />
    <g transform={`translate(${id === 1 ? 318 : 347} 176) rotate(${id === 2 ? 17 : -13})`} stroke={background} strokeWidth="5">
      <path fill={colors[0]} d="M0-100 114-46 0 8-114-46z" />
      <path fill={colors[1]} d="M-114-46 0 8v119l-114-54z" />
      <path fill={colors[2]} d="M0 8 114-46V73L0 127z" />
      <path fill="none" d="M-76-28 38-82m-76 72 114-54M-38-82 76-28m-114-36L38-10M-114-6 0 47 114-6m-228 40L0 87l114-53M-76-28V91m38-101v119m76-119v119m38-137V91" />
    </g>
    <text x="36" y="55" fill="white" opacity=".78" fontSize="16" fontWeight="700" letterSpacing="4">FLIPBOOK / 0{id + 1}</text>
    <text x="36" y="355" fill="white" fontSize="30" fontWeight="750">{name}</text>
  </svg>,
}));

export function AlbumPreview() {
  return <>
    <div className="title-row"><div><h1>比赛相册预览</h1><p>滑一下，翻一页。</p></div></div>
    <div className="panel album-preview-panel">
      <FlipBook photos={demoPages} />
      <p className="muted">翻页示意图 · 非真实赛事照片</p>
    </div>
    <p className="album-preview-back"><a href="#/records">返回参赛记录</a></p>
  </>;
}

export function PhotoAlbum({ storageKey }) {
  const [photos, setPhotos] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [manage, setManage] = useState(false);
  const [error, setError] = useState("");
  const fieldId = useId();
  useEffect(() => {
    if (!open) return;
    let active = true;
    readPhotos(storageKey).then((items) => { if (active) setPhotos(items); })
      .catch(() => { if (active) setError("此浏览器无法读取相册。"); });
    return () => { active = false; };
  }, [open, storageKey]);

  async function save(action) {
    setBusy(true);
    setError("");
    try { setPhotos(await action()); }
    catch (err) {
      setError(err instanceof DOMException ? "相册无法保存，设备空间可能不足。" : err.message || "相册无法保存。");
    } finally { setBusy(false); }
  }
  return <details className="award-list photo-album" onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>比赛相册{photos?.length ? ` · ${photos.length} 张` : ""}</summary>
    {open && <>
      {photos?.length ? <FlipBook photos={photos} /> : photos && <p className="muted">还没有照片。</p>}
      <div className="row">
        <label htmlFor={fieldId} className="sr-only">添加照片</label>
        <input id={fieldId} type="file" className="album-file" multiple accept="image/jpeg,image/png,image/webp,image/avif"
          disabled={busy || photos === null || photos.length >= photoLimit}
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? []);
            e.currentTarget.value = "";
            if (files.length) save(() => addPhotos(storageKey, files));
          }} />
        {photos?.length > 0 && <button type="button" className="button" aria-expanded={manage} onClick={() => setManage(!manage)}>管理照片</button>}
      </div>
      {manage && photos?.length > 0 && <ul className="album-files">
        {photos.map((photo) => <li key={photo.id}>
          <span>{photo.name}</span>
          <button type="button" className="button" disabled={busy} onClick={() => {
            if (window.confirm("从此浏览器的相册移除这张照片？原件不受影响。")) save(() => removePhoto(storageKey, photo.id));
          }}>移除</button>
        </li>)}
      </ul>}
      <p className="muted">照片只存在此浏览器，不含在 JSON 备份里。请保留原件。</p>
      {error && <p role="alert" className="error">{error}</p>}
    </>}
  </details>;
}
