// Percentage rollouts. Ops edit ROLLOUT and redeploy to change a percentage.
export const ROLLOUT = {
  'one-click-reorder': 5,
};

export function isEnabled(flag, userId) {
  const percent = ROLLOUT[flag] ?? 0;
  return Math.random() * 100 < percent;
}
