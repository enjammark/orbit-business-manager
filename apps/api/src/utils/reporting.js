function finiteNonNegative(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

export function completionRate(completed, total) {
  const totalCount = finiteNonNegative(total);
  if (totalCount === 0) return 0;
  const completedCount = Math.min(totalCount, finiteNonNegative(completed));
  return Math.round((completedCount / totalCount) * 100);
}
