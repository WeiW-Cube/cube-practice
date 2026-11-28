import test from "node:test";
import assert from "node:assert/strict";
import { cube3x3x3 } from "cubing/puzzles";
import { quoteDay, quoteIndex, msUntilQuoteDay, quotes } from "../src/quotes.mjs";
import { sampleFormulas, parseAttempts, attemptText, roundSummary } from "../src/cube-data.mjs";

test("quote is stable all day, with rollover at midnight in Beijing only", () => {
  const first = new Date("2026-11-27T16:00:00.000Z");
  const last = new Date("2026-11-28T15:59:59.999Z");
  const next = new Date("2026-11-28T16:00:00.000Z");
  assert.equal(quoteIndex(first), 0);
  assert.equal(quoteIndex(last), 0);
  assert.equal(quoteIndex(next), 1);
  assert.equal(quoteDay(next), quoteDay(last) + 1);
  assert.equal(msUntilQuoteDay(last), 1);
  assert.equal(msUntilQuoteDay(next), 86_400_000);
  assert.equal(quoteIndex(new Date("2026-11-27T15:59:59.999Z")), quotes.length - 1);
  assert.equal(quoteIndex(new Date(first.getTime() + quotes.length * 86_400_000)), 0);
});

test("competition attempts preserve order and +2/DNF/DNS", () => {
  const attempts = parseAttempts("15.42，14.88，DNF，16.01，15.09+2");
  assert.deepEqual(attempts.map(attemptText), ["15.42", "14.88", "DNF", "16.01", "15.09+2"]);
  assert.deepEqual(roundSummary(attempts, "Ao5"), { bestText: "14.88", avgText: "16.17" });
  assert.deepEqual(roundSummary(parseAttempts("12.34, DNS, 11.10"), "Mo3"), { bestText: "11.10", avgText: "DNF" });
  assert.equal(roundSummary(parseAttempts("15.11, 17.14"), "Ao5").avgText, null);
  assert.throws(() => parseAttempts("3:71.00"));
});

test("seed algorithms are legal, and ZBLL alternatives use the same case", async () => {
  const cube = await cube3x3x3.kpuzzle();
  for (const item of sampleFormulas) {
    const moves = item.moves.map((string) => cube.algToTransformation(string));
    assert.ok(moves.every((alg) => !alg.isIdentityTransformation()), item.id);
    assert.ok(moves.every((alg) => alg.isIdentical(moves[0])), item.id);
  }
});
