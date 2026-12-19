export function score(items: { points: number; maxPoints: number }[]) {
  const rated = items.filter((a) => a.maxPoints > 0);
  if (!rated.length) return null;
  return (
    (rated.reduce((sum, a) => sum + a.points / a.maxPoints, 0) * 10) /
    rated.length
  ).toFixed(2);
}
