import { attemptText, roundMetrics, roundSummary } from "./cube-data.mjs";

export const events = ["三阶", "二阶", "四阶", "五阶", "六阶", "七阶", "三阶单手", "三阶盲拧", "四阶盲拧", "五阶盲拧", "魔表", "五魔方", "金字塔", "斜转", "Square-1", "其他计时项目"];
export const formats = { Ao5: "五次平均", Mo3: "三次平均", Best: "取单次最佳" };
export const athleteNames = {
  A: { zh: "魏微深", en: "Wei Weishen" },
  B: { zh: "魏微明", en: "Wei Weiming" },
};
export const emptyArchive = { records: [], awards: [] };
export const meetingKey = ({ athlete, date, competition }) => JSON.stringify([athlete, date, competition]);
const roundKey = (entry) => JSON.stringify([meetingKey(entry), entry.event, entry.round]);
const awardKey = (entry) => JSON.stringify([meetingKey(entry), entry.event, entry.title, entry.filename]);

export function readArchive(value) {
  if (Array.isArray(value)) return { records: value, awards: [] };
  return value ?? emptyArchive;
}

export function httpsLink(raw) {
  if (typeof raw !== "string") throw new Error("请输入有效的 HTTPS 链接。");
  const text = raw.trim();
  if (!text) return "";
  let url;
  try { url = new URL(text); } catch { throw new Error("请输入有效的 HTTPS 链接。"); }
  if (url.protocol !== "https:" || url.username || url.password || text.length > 2048) {
    throw new Error("请输入有效的 HTTPS 链接。");
  }
  return url.href;
}

export function personalBests(records) {
  const byEvent = new Map();
  for (const record of [...records].sort((a, b) => b.date.localeCompare(a.date))) {
    if (!byEvent.has(record.event)) byEvent.set(record.event, { best: null, averages: {}, recent: [] });
    const event = byEvent.get(record.event);
    const result = roundMetrics(record.attempts, record.format);
    if (Number.isFinite(result.bestValue) && (!event.best || result.bestValue < event.best.value)) {
      event.best = { value: result.bestValue, text: result.bestText, record };
    }
    const priorAverage = event.averages[record.format];
    if (result.avgValue !== null && (!priorAverage || result.avgValue < priorAverage.value)) {
      event.averages[record.format] = { value: result.avgValue, text: result.avgText, record };
    }
    if (event.recent.length < 3) event.recent.push({ record, ...result });
  }
  return byEvent;
}

export const isMeetingDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(+time) && time.toISOString().slice(0, 10) === value;
};
const text = (value, max) => typeof value === "string" && Boolean(value.trim()) && value.length <= max;
const identifier = (value) => text(value, 80);
const commonFields = (entry) => entry && identifier(entry.id) && Object.hasOwn(athleteNames, entry.athlete)
  && (entry.date === "" || isMeetingDate(entry.date)) && text(entry.competition, 80);
const validAttempt = (a) => a && (["DNF", "DNS"].includes(a.status)
  || (["OK", "+2"].includes(a.status) && Number.isInteger(a.centis) && a.centis > 0 && a.centis <= 8640000));

export function makeBackup({ records, awards }) {
  return { kind: "cube-practice-records", version: 1, records, awards };
}

export function parseBackup(raw) {
  const data = JSON.parse(raw);
  if (data?.kind !== "cube-practice-records" || data.version !== 1 || !Array.isArray(data.records) || !Array.isArray(data.awards)) {
    throw new Error("请选择由参赛记录页导出的 JSON 备份。");
  }
  const records = data.records.map((entry, index) => {
    if (!commonFields(entry) || !events.includes(entry.event) || !text(entry.round, 32) || !Object.hasOwn(formats, entry.format)
      || !Array.isArray(entry.attempts) || entry.attempts.length < 1 || entry.attempts.length > (entry.format === "Mo3" ? 3 : 5)
      || !entry.attempts.every(validAttempt)) throw new Error(`第 ${index + 1} 条成绩格式有误。`);
    const { id, athlete, date, competition, event, round, format, attempts, official = "" } = entry;
    return { id, athlete, date, competition, event, round, format, official: httpsLink(official),
      attempts: attempts.map(({ status, centis }) => ["DNF", "DNS"].includes(status) ? { status } : { status, centis }) };
  });
  const awards = data.awards.map((entry, index) => {
    if (!commonFields(entry) || (entry.event !== "" && !events.includes(entry.event))
      || !text(entry.title, 80) || !text(entry.filename, 180)) throw new Error(`第 ${index + 1} 张奖状格式有误。`);
    const { id, athlete, date, competition, event, title, filename, url = "" } = entry;
    return { id, athlete, date, competition, event, title, filename, url: httpsLink(url) };
  });
  return { records, awards };
}

export function mergeArchive(current, incoming) {
  function append(existing, additions, keyFor) {
    const ids = new Set(existing.map((entry) => entry.id));
    const keys = new Set(existing.map(keyFor));
    return [...existing, ...additions.filter((entry) => {
      const key = keyFor(entry);
      if (ids.has(entry.id) || keys.has(key)) return false;
      ids.add(entry.id);
      keys.add(key);
      return true;
    })];
  }
  return { records: append(current.records, incoming.records, roundKey), awards: append(current.awards, incoming.awards, awardKey) };
}

export function recordsCsv(records) {
  const header = ["运动员", "日期", "赛事", "项目", "轮次", "赛制", "第1次", "第2次", "第3次", "第4次", "第5次", "单次最佳", "平均", "官方成绩链接"];
  const rows = records.map((r) => {
    const { bestText, avgText } = roundSummary(r.attempts, r.format);
    return [athleteNames[r.athlete].zh, r.date, r.competition, r.event, r.round, formats[r.format],
      ...Array.from({ length: 5 }, (_, i) => r.attempts[i] ? attemptText(r.attempts[i]) : ""), bestText, avgText ?? "", r.official ?? ""];
  });
  const cell = (value) => {
    const text = String(value ?? "");
    const safe = /^\s*[=+\-@＝＋－＠]|^[\t\r\n]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  return "\uFEFF" + [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
