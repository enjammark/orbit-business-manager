export function progressPercent(completed, total) {
  const safeNumber = value => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, number) : 0;
  };
  const totalCount = safeNumber(total);
  const completedCount = safeNumber(completed);
  return totalCount === 0
    ? 0
    : Math.min(100, Math.round((completedCount / totalCount) * 100));
}
