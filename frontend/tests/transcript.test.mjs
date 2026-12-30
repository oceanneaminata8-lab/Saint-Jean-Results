import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeOf, transcriptSummary } from "../src/domain/transcript.ts";

test("relevé summary matches the issued 2024-2025 semester 1 transcript", () => {
  const unit = (average, credits) => ({ average, credits, creditsEarned: average >= 10 ? credits : 0 });
  const s = transcriptSummary({ teachingUnits: [unit(14.88, 8), unit(14.73, 10), unit(14.6, 8), unit(14.34, 4)] });
  assert.equal(s.earned, 30);
  assert.equal(s.mgp.toFixed(2), "3.30");
  assert.equal(s.mention, 1); // Très Bien
  assert.deepEqual([gradeOf(18.6)[1], gradeOf(16.55)[1], gradeOf(13.2)[1], gradeOf(9.99)[1]], ["A+", "A", "B", "C-"]);
  // Points inside the ranges of the printed legend: D [1.3-1.7[, E [1-1.3[, F [0-1[.
  assert.deepEqual([8.5, 7.5, 6.9].map((m) => gradeOf(m).slice(1)), [["D", 1.3], ["E", 1], ["F", 0]]);
});
