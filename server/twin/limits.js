// Keeps one visitor from running up the bill. The counts live in this server
// instance's memory, so they are a speed bump rather than a guarantee: Vercel
// may run several instances, and each starts from zero. The hard stop is the
// monthly spend limit set on the Claude account.

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const MAX_VISITORS = 5000;

export function createLimiter({ perMinute = 6, perDay = 40, everyonePerDay = 400 } = {}) {
  const visitors = new Map();
  let everyone = [];

  // true when this visitor may ask now; counts the question if so
  return function allow(visitor, now = Date.now()) {
    everyone = everyone.filter((t) => now - t < DAY);
    const asked = (visitors.get(visitor) || []).filter((t) => now - t < DAY);
    const lastMinute = asked.filter((t) => now - t < MINUTE).length;
    if (lastMinute >= perMinute || asked.length >= perDay || everyone.length >= everyonePerDay) return false;
    asked.push(now);
    everyone.push(now);
    visitors.delete(visitor); // re-adding moves it to the end, so the oldest is dropped first
    visitors.set(visitor, asked);
    if (visitors.size > MAX_VISITORS) visitors.delete(visitors.keys().next().value);
    return true;
  };
}
