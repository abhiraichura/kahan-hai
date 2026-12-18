// Plans are bought per home. "test" mode switches Plus on without paying (to try the app).
// "razorpay" makes a payment link (UPI, cards) and switches Plus on when Razorpay confirms the payment.
import { HttpError, bad, json, readJson, hmacHex, safeEq, now, isTrialHost } from './util.js';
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
  // "test" gives Plus for free. It only works on a developer machine or *.workers.dev, unless ALLOW_TEST_BILLING=1, so it cannot go live by accident on your own domain.
  if (mode === 'test' && (isTrialHost(c.req.url) || env.ALLOW_TEST_BILLING === '1')) { await grant(env, hid, what, period, c.ctx); return json({ activated: true, test: true }); }
  if (mode === 'test') throw new HttpError(501, 'Payments are not switched on yet.');
  if (mode !== 'razorpay' || !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw new HttpError(501, 'Payments are not switched on yet.');
  const origin = new URL(c.req.url).origin, amount = price(env, what, period) * 100;
  const r = await (c.fetcher || fetch)('https://api.razorpay.com/v1/payment_links', {
    method: 'POST', headers: { authorization: 'Basic ' + btoa(env.RAZORPAY_KEY_ID + ':' + env.RAZORPAY_KEY_SECRET), 'content-type': 'application/json' },
    body: JSON.stringify({ amount, currency: 'INR', description: what === 'home' ? 'Loci: a second home' : `Loci Plus (${period === 'year' ? 'a year' : 'a month'})`, notes: { home: hid, period, what }, callback_url: origin + '/#/plans', callback_method: 'get', notify: { sms: false, email: false } }),
  });
  if (!r.ok) throw new HttpError(502, 'Could not start the payment. Please try again.');
  const j = await r.json(); return json({ url: j.short_url });
}
export async function razorpayWebhook(c) {
  const { env } = c, raw = await c.req.text(), secret = env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(501, 'Not set up');
  if (!safeEq(await hmacHex(secret, raw), c.req.headers.get('x-razorpay-signature') || '')) throw new HttpError(401, 'Bad signature');
  let ev; try { ev = JSON.parse(raw); } catch { throw bad('That did not look right'); }
  if (ev.event === 'payment_link.paid') {
    const link = ev.payload?.payment_link?.entity || {}, n = link.notes || {}, once = link.id || ev.payload?.payment?.entity?.id;
    if (n.home && once) {
      // Razorpay may send the same event more than once. Each payment counts once.
      const first = await env.DB.prepare('INSERT OR IGNORE INTO kv(k, v) VALUES (?, ?)').bind('rzp:' + String(once).slice(0, 80), String(now())).run();
      if (first.meta.changes) {
        try { await grant(env, n.home, n.what === 'home' ? 'home' : 'plus', n.period === 'year' ? 'year' : 'month', c.ctx); }
        catch (e) { await env.DB.prepare('DELETE FROM kv WHERE k = ?').bind('rzp:' + String(once).slice(0, 80)).run(); throw e; }   // let Razorpay retry
      }
    }
  }
  return json({ ok: true });
}

// In-app subscriptions (App Store and Google Play) are sold through RevenueCat. The phone app tells RevenueCat which HOME it is buying for
// (the app user id is the home id) and RevenueCat calls this address when the store confirms, renews or ends the subscription.
// Set REVENUECAT_WEBHOOK_AUTH to the same value you typed in RevenueCat's "Authorization header" box. Only this call can switch Plus on from a store.
export async function revenuecatWebhook(c) {
  const { env } = c, want = env.REVENUECAT_WEBHOOK_AUTH;
  if (!want) throw new HttpError(501, 'Not set up');
  if (!safeEq(c.req.headers.get('authorization') || '', want)) throw new HttpError(401, 'Not allowed');
  const ev = ((await c.req.json().catch(() => ({}))).event) || {}, hid = String(ev.app_user_id || ''), t = now();
  const home = hid ? await env.DB.prepare('SELECT id, owner_id, plan, plan_until FROM homes WHERE id = ?').bind(hid).first() : null;
  if (!home) return json({ ok: true, ignored: 'unknown home' }); // answer 200 so RevenueCat does not keep retrying
  const until = Number(ev.expiration_at_ms) || 0, isHome = String(ev.product_id || '').includes('home');
  const GRANT = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_EXTENDED']);
  const refunded = ev.type === 'CANCELLATION' && ev.cancel_reason === 'CUSTOMER_SUPPORT';
  if (GRANT.has(ev.type) && until > t) {
    if (isHome) await env.DB.prepare('UPDATE users SET home_slots = 2, slots_until = ? WHERE id = ?').bind(until, home.owner_id).run();
    else await env.DB.prepare("UPDATE homes SET plan = 'plus', plan_until = ? WHERE id = ?").bind(Math.max(until, home.plan === 'plus' ? home.plan_until || 0 : 0), hid).run();
  } else if (ev.type === 'EXPIRATION' || refunded) {
    // only take Plus away if it was this subscription that was holding it up (a Razorpay payment for a later date is left alone)
    if (isHome) await env.DB.prepare('UPDATE users SET slots_until = ? WHERE id = ? AND COALESCE(slots_until, 0) <= ?').bind(t, home.owner_id, (until || t) + 2 * DAY).run();
    else await env.DB.prepare("UPDATE homes SET plan_until = ? WHERE id = ? AND plan = 'plus' AND COALESCE(plan_until, 0) <= ?").bind(t, hid, (until || t) + 2 * DAY).run();
  } else return json({ ok: true, ignored: ev.type || 'none' });
  await notifyHub(env, hid, { t: 'members' }, c.ctx);
  return json({ ok: true });
}
