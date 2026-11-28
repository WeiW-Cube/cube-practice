import { readFile, writeFile } from "node:fs/promises";
import { addDays, athletes, competitionInfo, day, events, normalizeRound, reconcile, since } from "./wca-sync-data.mjs";

const wca = "https://www.worldcubeassociation.org/api/v0";
const live = "https://live.worldcubeassociation.org/api";
const cubing = "https://api.cubing.com/competitions";
const ids = Object.keys(athletes);
const target = "NanchangWinter2026";
const now = process.env.WCA_SYNC_NOW ? new Date(process.env.WCA_SYNC_NOW) : new Date();
const today = day(now);
const path = new URL("../public/wca-results.json", import.meta.url);
const before = JSON.parse(await readFile(path, "utf8"));
const errors = [];

async function json(url, { optional = false, query } = {}) {
  const request = await fetch(query ? `${url}?query=${encodeURIComponent(query)}` : url, {
    signal: AbortSignal.timeout(15000),
    headers: { Accept: "application/json", "User-Agent": "WeiW-Cube competition results sync" },
    redirect: "error",
  });
  if (request.status === 404 && optional) return null;
  if (!request.ok) throw Error(`${request.status} ${url}`);
  const body = await request.json();
  if (query) {
    if (body.errors?.length || !body.data) throw Error(`GraphQL error at ${url}: ${body.errors?.[0]?.message}`);
    return body.data;
  }
  return body;
}

function list(value) {
  if (!Array.isArray(value)) throw Error("Unexpected result list");
  return value;
}

function safe(task, where) {
  return task.catch((error) => { errors.push(`${where}: ${error.message}`); return null; });
}

const countryCalendar = safe(json(`${wca}/competitions?country_iso2=CN&start=${addDays(today, -7)}&end=${today}&per_page=100`).then(list), "WCA calendar");
const profiles = Promise.all(ids.map(async (id) => [id, await safe(Promise.all([
  json(`${wca}/persons/${id}/competitions`).then(list),
  json(`${wca}/persons/${id}/results`).then(list),
]), `WCA ${id}`)]));
const profileData = await profiles;
const calendar = await countryCalendar;
const candidates = new Map((calendar ?? []).map((event) => [event.id, event]));
const watched = new Set([target, ...before.competitions]);
const profileCompetitionIds = new Set();
for (const [, profile] of profileData) {
  for (const event of profile?.[0] ?? []) {
    if (event.end_date >= since && event.start_date <= today) {
      profileCompetitionIds.add(event.id);
      if (!candidates.has(event.id)) candidates.set(event.id, event);
    }
  }
}
for (const id of watched) if (!candidates.has(id)) candidates.set(id, null);

const received = [];
const finalScopes = new Set();
const supports = (r) => !!events[r.event_id];
async function officialFor(info, item, getWcif) {
  const existing = before.records.filter((r) => r.competitionId === info.id);
  const needsRefresh = info.endDate >= addDays(today, -7)
    || existing.some((r) => r.state === "live") || existing.length === 0;
  if (!needsRefresh) return;
  // Let the two official surfaces settle before replacing provisional results.
  if (Date.parse(item.results_posted_at) > now.getTime() - 10 * 60 * 1000) return;
  let officialField;
  for (const [wcaId, profile] of profileData) {
    if (!profile) continue;
    const results = profile[1].filter((r) => r.competition_id === info.id);
    const athleteRows = existing.filter((r) => r.athlete === athletes[wcaId]);
    if (!results.length && !athleteRows.length) continue;
    const wcif = results.length ? await getWcif() : null;
    const normalized = results.filter(supports).map((r) => normalizeRound({ info, wcif, wcaId,
      eventId: r.event_id, roundType: r.round_type_id, formatId: r.format_id, attempts: r.attempts,
      best: r.best, average: r.average, rank: r.pos, single: r.regional_single_record, mean: r.regional_average_record,
    })).filter(Boolean);
    if (new Set(normalized.map((r) => r.id)).size !== normalized.length) throw Error("Duplicate WCA rounds");
    received.push(...normalized);
    if (!athleteRows.some((row) => !normalized.some((next) => next.id === row.id))) continue;
    // A stale or partial athlete response must not trigger a false withdrawal.
    officialField ??= await json(`${wca}/competitions/${info.id}/results`).then(list);
    const fieldIds = officialField.filter((r) => r.wca_id === wcaId && supports(r)).map((r) => r.id);
    const profileIds = results.filter(supports).map((r) => r.id);
    if (officialField.length && JSON.stringify(fieldIds.sort()) === JSON.stringify(profileIds.sort())) {
      finalScopes.add(`${info.id}:${athletes[wcaId]}`);
    }
  }
}

async function cubingLive(info, wcif, registered) {
  const url = `${cubing}/${info.slug}/live`;
  const rounds = await json(`${url}/rounds`, { optional: true });
  if (rounds === null) return;
  const eligible = list(rounds).filter((r) => events[r.eventId] && (r.startedAt || r.status === "finished")
    && registered.some((p) => p.registration?.eventIds?.includes(r.eventId)));
  for (const round of eligible) {
    await safe((async () => {
      const result = await json(`${url}/results/${round.eventId}/${round.roundNumber}`);
      for (const r of list(result.results)) {
        if (!registered.some((p) => p.wcaId === r.competitor?.wcaId)) continue;
        const row = normalizeRound({ info, wcif, wcaId: r.competitor.wcaId, eventId: round.eventId,
          roundNumber: round.roundNumber, formatId: round.round?.format, attempts: r.attempts,
          best: r.best, average: r.average, rank: r.position, single: r.regionalSingleRecord,
          mean: r.regionalAverageRecord, live: true, link: `https://cubing.com/competition/${info.slug}/live`,
        });
        if (row) received.push(row);
      }
    })(), `${info.id} live ${round.eventId}/${round.roundNumber}`);
  }
}

let wcaLiveIndex;
async function nativeLive(info, wcif, registered) {
  const competitions = await (wcaLiveIndex ??= json(live, {
    query: `{ competitions(limit: 100, from: "${addDays(today, -7)}") { id wcaId } }`,
  }));
  const event = competitions.competitions.find((x) => x.wcaId === info.id);
  if (!event || !/^\d+$/.test(event.id)) return;
  const base = await json(live, { query: `{ competition(id: "${event.id}") {
    competitionEvents { event { id } rounds { id number active finished format { id } } }
  } }` });
  for (const { event: discipline, rounds } of base.competition.competitionEvents) {
    if (!events[discipline.id] || !registered.some((p) => p.registration?.eventIds?.includes(discipline.id))) continue;
    for (const round of rounds.filter((r) => (r.active || r.finished) && /^\d+$/.test(r.id))) {
      await safe((async () => {
        const response = await json(live, { query: `{ round(id: "${round.id}") {
          results { best average ranking singleRecordTag averageRecordTag attempts { result } person { wcaId } }
        } }` });
        for (const r of list(response.round.results)) {
          if (!registered.some((p) => p.wcaId === r.person.wcaId)) continue;
          const row = normalizeRound({ info, wcif, wcaId: r.person.wcaId, eventId: discipline.id, roundNumber: round.number,
            formatId: round.format.id, attempts: r.attempts.map((x) => x.result), best: r.best ?? 0, average: r.average ?? 0,
            rank: r.ranking, single: r.singleRecordTag, mean: r.averageRecordTag, live: true,
            link: `https://live.worldcubeassociation.org/competitions/${event.id}/rounds/${round.id}`,
          });
          if (row) received.push(row);
        }
      })(), `${info.id} WCA Live ${discipline.id}/${round.number}`);
    }
  }
}

async function syncCompetition(id, hint) {
  if (hint?.end_date < since || hint?.start_date > today || hint?.cancelled_at) return;
  if (!/^[a-zA-Z0-9]+$/.test(id)) throw Error("Invalid event ID");
  let item = hint;
  if (!item || !Object.hasOwn(item, "results_posted_at") || profileCompetitionIds.has(id)) item = await json(`${wca}/competitions/${id}`);
  if (item.cancelled_at || item.end_date < since || item.start_date > today) return;
  const info = competitionInfo(item);
  let wcif;
  const getWcif = () => wcif ??= json(`${wca}/competitions/${id}/wcif/public`);
  if (item.results_posted_at) return officialFor(info, item, getWcif);
  if (info.endDate < addDays(today, -7)) return;
  const config = await getWcif();
  const registered = config.persons.filter((p) => ids.includes(p.wcaId) && p.registration?.status === "accepted");
  if (!registered.length) return;
  watched.add(id);
  if (info.slug) await cubingLive(info, config, registered);
  else if (item.scoretaking_software !== "external") await nativeLive(info, config, registered);
}

const queue = [...candidates.entries()];
await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
  for (let entry; (entry = queue.shift());) await safe(syncCompetition(...entry), entry[0]);
}));
const after = reconcile(before, received, watched, now, finalScopes);
console.log(`${today}: ${after.records.length} synchronized round(s), ${after.notices.length} recent notice(s), ${after.competitions.length} tracked competition(s).`);
if (errors.length) {
  for (const error of errors) console.warn(error);
  if (!(calendar || profileData.some(([, value]) => value))) process.exitCode = 1;
}
if (process.argv.includes("--write") && !process.exitCode && JSON.stringify(after) !== JSON.stringify(before)) {
  await writeFile(path, JSON.stringify(after, null, 2) + "\n");
}
