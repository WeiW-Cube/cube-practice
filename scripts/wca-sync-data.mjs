export const athletes = { "2025WEIW02": "A", "2025WEIW01": "B" };
export const events = {
  "333": "三阶", "222": "二阶", "444": "四阶", "555": "五阶", "666": "六阶", "777": "七阶",
  "333oh": "三阶单手", "333bf": "三阶盲拧", "444bf": "四阶盲拧", "555bf": "五阶盲拧",
  clock: "魔表", minx: "五魔方", pyram: "金字塔", skewb: "斜转", sq1: "Square-1",
};
export const since = "2026-11-29";
export const day = (value) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(value);
export const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timeValue = (value) => Number.isInteger(value) && value >= -2 && value <= 8640000;
const labels = { 1: "第一轮", 2: "第二轮", 3: "半决赛", 4: "第四轮" };

export function competitionInfo(item) {
  if (!/^[a-zA-Z0-9]+$/.test(item.id) || !datePattern.test(item.start_date) || !datePattern.test(item.end_date)) {
    throw Error("Invalid WCA competition metadata");
  }
  let slug = "";
  if (item.website) {
    const url = new URL(item.website);
    if (["cubing.com", "www.cubing.com"].includes(url.hostname)) {
      slug = /^\/competition\/([a-zA-Z0-9-]+)\/?$/.exec(url.pathname)?.[1] ?? "";
    }
  }
  return {
    id: item.id, date: item.start_date, endDate: item.end_date, slug,
    competition: (item.id === "NanchangWinter2026" ? "2026WCA南昌冬季魔方赛" : item.name).slice(0, 80),
  };
}

export function normalizeRound({ info, wcif, wcaId, eventId, roundNumber, roundType, final, formatId,
  attempts: raw, best, average, rank, single, mean, live, link }) {
  const athlete = athletes[wcaId], event = events[eventId];
  const format = { a: "Ao5", m: "Mo3", 1: "Best", 2: "Best", 3: "Best" }[formatId];
  if (!athlete || !event || !format) return null;
  const rounds = wcif?.events.find((e) => e.id === eventId)?.rounds;
  const n = roundNumber ?? ({ 1: 1, d: 1, 2: 2, e: 2, 3: 3, g: 3,
    f: rounds?.length, c: rounds?.length, b: 0, h: 0 })[roundType];
  if (!Number.isInteger(n) || n < 0 || n > 9) throw Error(`Unidentified round for ${info.id}/${eventId}/${roundType}`);
  const isFinal = final ?? (roundType ? ["f", "c"].includes(roundType) : n === rounds?.length);
  if (!Array.isArray(raw) || raw.length > 5 || !raw.every(timeValue) || !timeValue(best) || !timeValue(average)) {
    throw Error(`Invalid attempt data for ${info.id}/${eventId}/${n}`);
  }
  const values = raw.slice();
  while (values.at(-1) === 0) values.pop(); // WCA pads unattempted solves with zero.
  if (!values.length || values.every((v) => v === -2) || values.includes(0) || best === 0) return null;
  const attempts = values.map((value) => value === -1 ? { status: "DNF" } : value === -2 ? { status: "DNS" } : { status: "OK", centis: value });
  const id = `wcas-${athlete}-${info.id}-${eventId}-r${n}`;
  const official = link ?? `https://www.worldcubeassociation.org/competitions/${info.id}/results/all`;
  const mark = (tag) => /^(?:WR|CR|NR|AfR|AsR|ER|NAR|OcR|SAR)$/.test(tag) ? tag.toUpperCase() : "";
  return {
    id, athlete, date: info.date, endDate: info.endDate, competition: info.competition, event,
    round: n === 0 ? "资格赛" : isFinal ? "决赛" : labels[n] ?? `第 ${n} 轮`, format, official,
    source: live ? "WCA 赛事直播" : "WCA", state: live ? "live" : "official", competitionId: info.id,
    roundNumber: n, best, average: format === "Best" ? 0 : average,
    position: Number.isInteger(rank) && rank > 0 ? rank : null, attempts,
    singleMark: mark(single), averageMark: format === "Best" ? "" : mark(mean),
  };
}

function comparable(row) {
  return JSON.stringify([row.attempts, row.best, row.average, row.position, row.singleMark, row.averageMark]);
}

export function reconcile(before, received, watched, now, finalScopes = new Set()) {
  const today = day(now);
  const noticeCutoff = addDays(today, -7);
  const records = new Map(before.records.map((r) => [r.id, r]));
  const notices = [...before.notices.filter((n) => day(new Date(n.at)) >= noticeCutoff)];
  const incoming = new Map();
  for (const row of received) {
    const previous = incoming.get(row.id);
    if (!previous || row.state === "official") incoming.set(row.id, row);
  }
  const notify = (old, next) => {
    if (today > addDays(old.endDate, 7)) return;
    const { id, athlete, competition, event, round } = old;
    const snapshot = ({ attempts, best, average, position, singleMark, averageMark }) =>
      ({ attempts, best, average, position, singleMark, averageMark });
    notices.unshift({ id, at: now.toISOString(), athlete, competition, event, round,
      before: snapshot(old), after: next ? snapshot(next) : null });
  };
  for (const [id, next] of incoming) {
    const old = records.get(id);
    if (old?.state === "official" && next.state === "live") continue;
    if (old && comparable(old) !== comparable(next)) notify(old, next);
    records.set(id, next);
  }
  for (const [id, row] of records) {
    if (finalScopes.has(`${row.competitionId}:${row.athlete}`) && incoming.get(id)?.state !== "official") {
      notify(row, null);
      records.delete(id);
    }
  }
  return {
    version: 1,
    records: [...records.values()].sort((a, b) => b.date.localeCompare(a.date)
      || a.athlete.localeCompare(b.athlete) || a.event.localeCompare(b.event) || a.roundNumber - b.roundNumber),
    notices: notices.slice(0, 80),
    competitions: [...new Set([...before.competitions, ...watched])].sort(),
  };
}
