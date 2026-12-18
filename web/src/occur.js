// When will a repeating reminder ring in the next few days? Used to line up on-device notifications.
// Pure maths on top of the same rule the server uses to move a reminder on after it rings.
import { nextDue } from '../../src/due.js';

export const HORIZON = 7 * 864e5;
export function occurrences(due, meta, now, horizon = HORIZON, cap = 12) {
  const out = []; if (!due) return out;
  let d = due, guard = 0;
  while (d != null && d <= now + horizon && out.length < cap && guard++ < 500) {
    if (d > now + 2000) out.push(d);
    d = nextDue(d, meta || {}, d);
  }
  return out;
}

// Which of a reminder's people is it for? Mirrors the server's rule (src/cron.js recipientsOf).
export function isForMe(r, me, activeIds = []) {
  const list = String(r.meta?.to_users || '').split(',').filter(Boolean);
  if (list.length) return list.includes(me);
  if (r.aud === 'home') return !activeIds.length || activeIds.includes(me);
  return r.to === me;
}

// Small stable whole number for a notification id (phones want a 32-bit integer).
export function noteId(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 1) || 1; }
