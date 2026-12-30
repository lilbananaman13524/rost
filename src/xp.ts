export function amount(
  r: { scale: number; difficulty: number; noXP?: boolean },
  bonus: number,
) {
  if (r.noXP) return 0;
  return Math.round(
    [10, 25, 50, 100, 200, 500][r.scale] *
      [0.5, 0.75, 1, 1.5, 2][r.difficulty] *
      bonus,
  );
}

// Keep the edited percentage exact. Allocate rounding points by largest remainder.
export function distributeWeights(
  weights: number[],
  index: number,
  value: number,
) {
  const others = weights.map((weight, i) => (i === index ? 0 : weight));
  const sum = others.reduce((a, b) => a + b, 0);
  const ratios = sum ? others : others.map((_, i) => (i === index ? 0 : 1));
  const divisor = sum || weights.length - 1;
  const shares = ratios.map((v) => v * (100 - value));
  const result = shares.map((v) => Math.floor(v / divisor));
  result[index] = value;
  const left = 100 - result.reduce((a, b) => a + b, 0);
  const order = shares
    .map((v, i) => ({ i, remainder: v % divisor }))
    .filter((row) => row.i !== index);
  order.sort((a, b) => b.remainder - a.remainder);
  for (const row of order.slice(0, left)) result[row.i]++;
  return result;
}
