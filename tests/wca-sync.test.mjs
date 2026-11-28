import assert from "node:assert/strict";
import test from "node:test";
import { normalizeRound, reconcile } from "../scripts/wca-sync-data.mjs";

const seed = { version: 1, records: [], notices: [], competitions: [] };
const info = { id: "NanchangWinter2026", date: "2026-11-29", endDate: "2026-11-29", competition: "南昌冬季赛" };
const wcif = { events: [{ id: "333", rounds: [{}, {}, {}] }] };
const options = { info, wcif, wcaId: "2025WEIW02", eventId: "333", formatId: "a", attempts: [808, 800, 801, 802, 803],
  best: 800, average: 802, rank: 2 };
const date = (d) => new Date(`${d}T02:00:00Z`);

test("live and final matching is independent of the two platforms' round IDs", () => {
  const live = normalizeRound({ ...options, roundNumber: 3, live: true });
  const official = normalizeRound({ ...options, roundType: "f" });
  assert.equal(live.id, official.id);
  assert.equal(live.round, "决赛");
  assert.equal(official.round, "决赛");
  assert.equal(normalizeRound({ ...options, wcaId: "2022TEST01", roundType: "f" }), null);
  assert.equal(normalizeRound({ ...options, attempts: [0, 0, 0, 0, 0], best: 0, roundType: "f" }), null);
  const initial = reconcile(seed, [live], [info.id], date("2026-11-29"));
  const next = reconcile(initial, [official], [info.id], date("2026-12-01"));
  assert.deepEqual(next.records, [official]);
  assert.deepEqual(next.notices, []);
  assert.deepEqual(reconcile(next, [live], [info.id], date("2026-12-02")), next);
});

test("corrections within seven days notify once; results after the window still replace provisional", () => {
  const live = normalizeRound({ ...options, roundNumber: 1, live: true });
  const official = normalizeRound({ ...options, roundType: "1", attempts: [790, 800, 801, 802, 803], best: 790, average: 801, rank: 1 });
  const initial = reconcile(seed, [live], [info.id], date("2026-11-29"));
  const changed = reconcile(initial, [official], [info.id], date("2026-12-06"));
  assert.equal(changed.notices.length, 1);
  assert.equal(changed.notices[0].before.best, 800);
  assert.equal(changed.notices[0].after.best, 790);
  assert.deepEqual(reconcile(changed, [official], [info.id], date("2026-12-06")), changed);
  const late = reconcile(initial, [official], [info.id], date("2026-12-07"));
  assert.deepEqual(late.records, [official]);
  assert.deepEqual(late.notices, []);
});

test("only a successful official scope can remove a previously streamed round", () => {
  const liveA = normalizeRound({ ...options, roundNumber: 1, live: true });
  const liveB = normalizeRound({ ...options, wcaId: "2025WEIW01", roundNumber: 1, live: true });
  const initial = reconcile(seed, [liveA, liveB], [info.id], date("2026-11-29"));
  assert.deepEqual(reconcile(initial, [], [], date("2026-11-30")), initial);
  const next = reconcile(initial, [], [], date("2026-11-30"), new Set([`${info.id}:A`]));
  assert.deepEqual(next.records, [liveB]);
  assert.equal(next.notices[0].after, null);
});
