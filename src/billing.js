// Plans are bought per home. "test" mode switches Plus on without paying (to try the app).
// "razorpay" makes a payment link (UPI, cards) and switches Plus on when Razorpay confirms the payment.
import { HttpError, bad, json, readJson, hmacHex, safeEq, now } from './util.js';
import { getMember, getHome } from './homes.js';
import { notifyHub } from './hubclient.js';
const DAY = 864e5;
const periodMs = (p) => (p === 'year' ? 366 * DAY : 31 * DAY);
const price = (env, what, period) => Number(what === 'home' ? env.PRICE_HOME_MONTH || 49 : period === 'year' ? env.PRICE_YEAR || 799 : env.PRICE_MONTH || 99);

export async function startTrial(c) {
  const { env, user } = c, hid = c.params.h, home = await getHome(env, hid);
  if (home.owner_id !== user.id) throw new HttpError(403, 'Only the owner can change the plan');
  if (home.trial_used) throw bad('The free trial was already used for this home.');
  await env.DB.prepare("UPDATE homes SET plan = 'plus', plan_until = ?, trial_used = 1 WHERE id = ?").bind(now() + 14 * DAY, hid).run();
  await notifyHub(env, hid, { t: 'members' }, c.ctx);
  return json({ ok: true, until: now() + 14 * DAY });
}
async function grant(env, hid, what, period, ctx, uid) {
  const home = await getHome(env, hid);
  if (what === 'home') {
    const u = await env.DB.prepare('SELECT slots_until FROM users WHERE id = ?').bind(home.owner_id).first();
    await env.DB.prepare('UPDATE users SET home_slots = 2, slots_until = ? WHERE id = ?').bind(Math.max(u?.slots_until || 0, now()) + periodMs(period), home.owner_id).run();
    return;
  }
  const until = Math.max(home.plan === 'plus' ? home.plan_until || 0 : 0, now()) + periodMs(period);
  await env.DB.prepare("UPDATE homes SET plan = 'plus', plan_until = ? WHERE id = ?").bind(until, hid).run();
  await notifyHub(env, hid, { t: 'members' }, ctx);
}
export async function checkout(c) {
  const { env, user } = c, hid = c.params.h, home = await getHome(env, hid), b = await readJson(c.req);
  if (home.owner_id !== user.id) throw new HttpError(403, 'Only the owner can change the plan');
  const period = b.period === 'year' ? 'year' : 'month', what = b.what === 'home' ? 'home' : 'plus', mode = env.BILLING_MODE || 'test';
  if (mode === 'test') { await grant(env, hid, what, period, c.ctx); return json({ activated: true, test: true }); }
  if (mode !== 'razorpay' || !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw new HttpError(501, 'Payments are not switched on yet.');
  const origin = new URL(c.req.url).origin, amount = price(env, what, period) * 100;
  const r = await (c.fetcher || fetch)('https://api.razorpay.com/v1/payment_links', {
    method: 'POST', headers: { authorization: 'Basic ' + btoa(env.RAZORPAY_KEY_ID + ':' + env.RAZORPAY_KEY_SECRET), 'content-type': 'application/json' },
    body: JSON.stringify({ amount, currency: 'INR', description: what === 'home' ? 'Kahan Hai: a second home' : `Kahan Hai Plus (${period === 'year' ? 'a year' : 'a month'})`, notes: { home: hid, period, what }, callback_url: origin + '/#/plans', callback_method: 'get', notify: { sms: false, email: false } }),
  });
  if (!r.ok) throw new HttpError(502, 'Could not start the payment. Please try again.');
  const j = await r.json(); return json({ url: j.short_url });
}
export async function razorpayWebhook(c) {
  const { env } = c, raw = await c.req.text(), secret = env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(501, 'Not set up');
  if (!safeEq(await hmacHex(secret, raw), c.req.headers.get('x-razorpay-signature') || '')) throw new HttpError(401, 'Bad signature');
  const ev = JSON.parse(raw);
  if (ev.event === 'payment_link.paid') {
    const n = ev.payload?.payment_link?.entity?.notes || {};
    if (n.home) await grant(env, n.home, n.what === 'home' ? 'home' : 'plus', n.period === 'year' ? 'year' : 'month', c.ctx);
  }
  return json({ ok: true });
}
