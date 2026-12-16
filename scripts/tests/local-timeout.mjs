// Opt in on a busy development machine with LOCAL_SLOW_TESTS=1.
// Keep the Vitest, subprocess and node:test deadlines in sync. CI always
// enforces the original budgets, including when this flag is inherited.
export function localTimeout(milliseconds) {
  return !process.env.CI && process.env.LOCAL_SLOW_TESTS === '1' ? milliseconds * 6 : milliseconds
}
