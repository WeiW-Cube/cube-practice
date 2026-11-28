import test from "node:test";
import assert from "node:assert/strict";
import { parseAttempts } from "../src/cube-data.mjs";
import { makeBackup, mergeArchive, parseBackup, personalBests, readArchive, recordsCsv } from "../src/record-data.mjs";

const record = {
  id: "a1", athlete: "A", date: "2026-11-28", competition: "=测试赛", event: "三阶",
  round: "第一轮", format: "Ao5", attempts: parseAttempts("14.00+2 15 17 19 DNF"),
};
const award = {
  id: "award1", athlete: "A", date: record.date, competition: record.competition,
  event: "三阶", title: "奖状", filename: "奖状.pdf", url: "https://example.com/private",
};

test("legacy scores persist through a backup round-trip and duplicate imports preserve existing entries", () => {
  const legacy = readArchive([record]);
  const incoming = parseBackup(JSON.stringify(makeBackup({ records: [{ ...record, id: "a2" }], awards: [award] })));
  const merged = mergeArchive(legacy, incoming);
  assert.deepEqual(merged.records, [record]);
  assert.deepEqual(merged.awards, [award]);
  assert.deepEqual(mergeArchive(merged, incoming), merged);
  assert.match(recordsCsv(merged.records), /"'=测试赛"/);
  assert.throws(() => parseBackup(JSON.stringify(makeBackup({
    records: [record], awards: [{ ...award, url: "javascript:alert(1)" }],
  }))));
});

test("personal best applies penalties and separates average formats and events", () => {
  const results = personalBests([
    record,
    { ...record, id: "a2", format: "Mo3", attempts: parseAttempts("12 13 14") },
    { ...record, id: "a3", event: "二阶", attempts: parseAttempts("DNF DNF 9 10 11") },
  ]);
  assert.equal(results.get("三阶").best.text, "12.00");
  assert.equal(results.get("三阶").averages.Ao5.text, "17.33");
  assert.equal(results.get("三阶").averages.Mo3.text, "13.00");
  assert.equal(results.get("二阶").best.text, "9.00");
  assert.equal(results.get("二阶").averages.Ao5, undefined);
});
