// When is a repeating reminder due next? Pure maths, shared by the server (to move the reminder on after it rings)
// and by the phone apps (to line up the next few days of on-device notifications).
const DAY = 864e5;
export function nextDue(due, meta, t) {
  const rep = meta.repeat || 'once', tz = (meta.tz ?? 330) * 60e3;
  if (rep === 'once') return null;
  if (rep === 'interval') {
    const stepMs = Math.max(1, Math.min(1440, Math.round(Number(meta.every) || 15))) * 60e3;
    let d = due + stepMs;
    while (d <= t) d += stepMs;
    return meta.until && d > meta.until ? null : d;
  }
  let d = due;
  const step = () => {
    if (rep === 'yearly') { const x = new Date(d); x.setUTCFullYear(x.getUTCFullYear() + 1); d = x.getTime(); }
    else if (rep === 'monthly') { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + 1); d = x.getTime(); }
    else d += rep === 'weekly' ? 7 * DAY : DAY;
  };
  step(); let guard = 0;
  while ((d <= t || (rep === 'weekdays' && [0, 6].includes(new Date(d + tz).getUTCDay()))) && guard++ < 800) step();
  return d;
}
