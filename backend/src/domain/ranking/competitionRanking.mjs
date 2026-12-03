// Ranking bounded context — Final batch position (FR13):
//   RANK finalResults BY finalAverage DESC WHERE semester AND batch.
// Competition ranking: tied averages share a position (1, 1, 3).
export const TIE_RULE = "competition";

export function competitionRanks(rows) {
  const sorted = [...rows].sort((a, b) => b.finalAverage - a.finalAverage || a.studentId.localeCompare(b.studentId));
  let position = 1;
  return sorted.map((row, i) => {
    if (i === 0 || row.finalAverage !== sorted[i - 1].finalAverage) position = i + 1;
    return { ...row, position };
  });
}

// Positions can be published only for the complete, current, published batch.
export const isPublishable = (rows, batchSize) =>
  batchSize > 0 &&
  rows.length === batchSize &&
  rows.every(
    (r) =>
      r.status === "PUBLISHED" &&
      r.rankingStatus === "VALIDATED" &&
      r.total === batchSize &&
      r.rankedFinalComputedAt?.getTime() === r.computedAt?.getTime(),
  );
