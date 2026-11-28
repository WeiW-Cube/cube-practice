import test from "node:test";
import assert from "node:assert/strict";
import { parseAttempts } from "../src/cube-data.mjs";
import { albumKey, makeBackup, mergeArchive, parseBackup, personalBests, readArchive, recordsCsv } from "../src/record-data.mjs";
import { photoLimit, photoSelection } from "../src/album-data.mjs";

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

test("date-only meetings round-trip separately from results and share an album between athletes", () => {
  const meeting = { id: "meeting-a", athlete: "A", date: "2025-07-01", endDate: "2025-07-02",
    competition: "测试杯", official: "https://example.com/results" };
  const other = { ...meeting, id: "meeting-b", athlete: "B" };
  const archive = { records: [record], awards: [award], meetings: [meeting, other] };
  assert.equal(albumKey(meeting), albumKey(other));
  assert.notEqual(albumKey(meeting), albumKey({ ...other, date: "2025-07-03" }));
  const restored = parseBackup(JSON.stringify(makeBackup(archive)));
  assert.deepEqual(restored.meetings, [meeting, other]);
  assert.deepEqual(mergeArchive(restored, restored), restored);
  assert.throws(() => parseBackup(JSON.stringify(makeBackup({ ...archive, meetings: [{ ...meeting, endDate: "2025-06-30" }] }))));
});

test("local albums reject oversized batches and non-photo attachments", () => {
  const image = new File(["test"], "sample.png", { type: "image/png" });
  assert.equal(photoSelection([image])[0].blob, image);
  assert.throws(() => photoSelection([image], photoLimit));
  assert.throws(() => photoSelection([new File(["<svg/>"], "sample.svg", { type: "image/svg+xml" })]));
});

test("official superscripts and nine-attempt head-to-head scores survive JSON and CSV export", () => {
  const marked = { ...record, event: "镜面", sourceEvent: "三阶镜面", singleMark: "PR", averageMark: "CR" };
  const match = { ...record, id: "pk", round: "决赛", format: "PK5", matchScore: "3:5",
    attempts: parseAttempts("9 8 7 8 9 8 9 8 9", 9) };
  const archive = { records: [marked, match], awards: [] };
  const restored = parseBackup(JSON.stringify(makeBackup(archive)));
  assert.deepEqual(restored.records.map(({ official, ...entry }) => entry), archive.records);
  assert.equal(restored.records[1].attempts.length, 9);
  const [header, markedRow, matchRow] = recordsCsv(restored.records).split("\r\n");
  assert.match(header, /"第9次","单次最佳","单次上标","平均","平均上标","对抗比分"/);
  assert.match(markedRow, /"三阶镜面".*"PR","17\.33","CR"/);
  assert.match(matchRow, /"9\.00","7\.00","","","","3:5"/);
  assert.throws(() => parseBackup(JSON.stringify(makeBackup({ ...archive,
    records: [{ ...match, averageMark: "PR" }] }))));
});
