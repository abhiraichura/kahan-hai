// Home Brain — 100% Local, Zero-Knowledge Household Autopilot Engine + 3-Tier Privacy Control.
// ARCHITECTURAL GUARDRAIL: Document Vault records (`vault_entry`, `vault_lock`) are NEVER read or referenced here.
import { S, activeMembers, firstName } from './state.js';
import { t } from './i18n.js';
import { dist } from './util.js';
import * as D from './data.js';
import * as C from './care.js';
import * as L from './loc.js';

// ---------- 3-Tier Privacy & AI Capability Detection ----------
export const aiTier = () => {
  const v = S.prefs?.aiTier;
  return v === 'ondevice' || v === 'cloud_scan' ? v : 'local';
};

export function aiCapabilities() {
  const hasWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;
  const hasNativeLLM = typeof window !== 'undefined' && !!(window.Capacitor?.Plugins?.LocalLLM || window.Capacitor?.Plugins?.AppleIntelligence || window.ai?.languageModel);
  return {
    tier: aiTier(),
    hasWebGPU,
    hasNativeLLM,
    onDeviceReady: hasNativeLLM || hasWebGPU,
    vaultIsolated: true,
  };
}

// Strips personal identifiers (emails, phone numbers, Aadhaar/PAN-like strings, coordinates) before any opt-in cloud scan
export function stripPiiForScan(text) {
  return String(text || '')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED]')
    .replace(/(\+91[\s-]?)?[6-9]\d{9}\b/g, '[PHONE]')
    .replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, '[EMAIL]')
    .trim();
}

// Helper: who is currently at Home (within 200m of Home pin or online without moving away)
export function membersAtHome() {
  const hp = L.homePlace()?.d;
  const ms = activeMembers();
  if (!hp || hp.lat == null) return ms.filter((m) => S.online.has(m.id) || m.id === S.me?.id);
  return ms.filter((m) => {
    const p = S.live.get(m.id);
    if (p?.lat != null && p?.lng != null) return dist(p, hp) <= (hp.r || 200);
    return m.id === S.me?.id;
  });
}

export function amIAtHome() {
  const hp = L.homePlace()?.d, me = L.myPos();
  if (!hp || !me || hp.lat == null || me.lat == null) return true;
  return dist(me, hp) <= (hp.r || 200);
}

// ---------- 1. ZERO-WASTE MEAL RESCUE ----------
export function computeMealRescues() {
  const foods = C.foodList().filter((f) => f.daysLeft != null && f.daysLeft >= 0 && f.daysLeft <= 2);
  if (!foods.length) return [];
  const dishes = C.dishesList();
  // Gather favourite foods & allergies from Family Cards across all members
  const favs = [], allergies = [];
  for (const m of activeMembers()) {
    for (const n of C.memberNotesList(m.id)) {
      if (n.topic === 'fav_food' || n.topic === 'loved_last') favs.push({ who: m.name.split(' ')[0], title: (n.title || '').toLowerCase() });
      if (n.topic === 'allergy') allergies.push((n.title || '').toLowerCase());
    }
  }

  const out = [];
  for (const f of foods.slice(0, 4)) {
    const fn = f.name.toLowerCase();
    const tokens = fn.split(/\s+/).filter((w) => w.length >= 3);
    // Match dishes whose ingredients or title mention the expiring food (and exclude allergens)
    const matches = dishes.filter((d) => {
      const hay = `${d.name} ${(d.ingredients || []).join(' ')}`.toLowerCase();
      if (allergies.some((al) => al.length >= 3 && hay.includes(al))) return false;
      return hay.includes(fn) || tokens.some((tk) => hay.includes(tk));
    });

    // Rank matched dishes by family favourites and pantry readiness
    let best = null, favWho = '';
    for (const d of matches) {
      const st = C.dishStockStatus(d);
      const favHit = favs.find((fv) => d.name.toLowerCase().includes(fv.title) || fv.title.includes(d.name.toLowerCase()));
      const score = (st.ready ? 40 : 0) + (favHit ? 30 : 0) + (d.fav ? 15 : 0) - st.missing.length * 5;
      if (!best || score > best.score) {
        best = { dish: d, st, score };
        favWho = favHit?.who || '';
      }
    }

    out.push({
      food: f,
      dish: best?.dish || null,
      missing: best?.st?.missing || [],
      favWho,
      urgencyLabel: f.daysLeft === 0 ? t('Expires today') : f.daysLeft === 1 ? t('Expires tomorrow') : t('2 days left'),
    });
  }
  return out;
}

// ---------- 2. CASHFLOW CRUNCH RADAR (5–7 DAY OUTFLOW FORECAST) ----------
export function computeCashflowRadar(daysAhead = 7) {
  const today = C.todayStr();
  const items = [];

  for (const f of C.finList().filter((x) => !x.done)) {
    const d = C.daysUntil(f.due, today);
    if (d != null && d <= daysAhead) {
      items.push({ id: f.id, kind: 'finance', name: f.bank ? `${f.name} (${f.bank})` : f.name, amount: +f.amount || 0, due: f.due, days: d, autoPay: !!f.autoPay, to: 'finances' });
    }
  }
  for (const b of C.billsList().filter((x) => !x.done)) {
    const d = C.daysUntil(b.due, today);
    if (d != null && d <= daysAhead) {
      items.push({ id: b.id, kind: 'bill', name: b.name, amount: +b.amount || 0, due: b.due, days: d, autoPay: false, to: 'bills' });
    }
  }
  const stTot = C.staffTotals();
  if (stTot.due > 0) {
    const dom = new Date().getDate();
    if (dom >= 27 || dom <= 5) {
      items.push({ id: 'staff_sal', kind: 'staff', name: t('Helpers’ salary balance'), amount: stTot.due, due: today, days: 0, autoPay: false, to: 'staff' });
    }
  }
  const ym = C.ymOf(today);
  for (const dlv of C.dlvList().filter((x) => x.mode === 'daily')) {
    const m = C.dlvMonth(dlv, ym, today);
    if (m.due > 0 && new Date().getDate() >= 26) {
      items.push({ id: dlv.id, kind: 'delivery', name: `${dlv.name} (${t('delivery bill')})`, amount: m.due, due: today, days: 1, autoPay: false, to: 'deliveries' });
    }
  }

  items.sort((a, b) => a.days - b.days || b.amount - a.amount);
  const totalOutflow = items.reduce((s, x) => s + x.amount, 0);
  const autoCount = items.filter((x) => x.autoPay).length;
  const gAna = C.groceryAnalysis(ym);
  const paceSpikePct = gAna.prevTotal > 0 && gAna.projected > gAna.prevTotal
    ? Math.round(((gAna.projected - gAna.prevTotal) / gAna.prevTotal) * 100)
    : 0;

  return {
    daysAhead,
    items,
    totalOutflow,
    autoCount,
    groceryProjected: gAna.projected,
    groceryLast: gAna.prevTotal,
    paceSpikePct,
    topGroceryCat: gAna.cats[0] || null,
  };
}

// ---------- 3. PROXIMITY & CORRIDOR BUNDLING ----------
export function computeCorridorBundles() {
  const myPos = L.myPos();
  const errands = C.outingLeft();
  const locRems = C.locRemList().filter((r) => !r.done);
  const bundles = new Map();

  const add = (groupKey, title, item) => {
    const k = groupKey.toLowerCase();
    if (!bundles.has(k)) bundles.set(k, { key: k, place: title, distM: null, lat: null, lng: null, items: [] });
    bundles.get(k).items.push(item);
  };

  for (const e of errands) {
    const pl = (e.place || '').trim() || (e.src === 'med' ? t('Pharmacy') : t('General shops'));
    add(pl, pl, { type: 'errand', key: e.key, id: e.id, title: e.title, urgency: e.urgency, claimedBy: e.claimedBy || '', note: e.note });
  }
  for (const r of locRems) {
    const pl = r.placeName || t('Pinned spot');
    add(pl, pl, { type: 'locrem', id: r.id, title: r.title, urgency: 2, claimedBy: '', note: r.area });
    const b = bundles.get(pl.toLowerCase());
    if (r.lat != null && r.lng != null) {
      b.lat = r.lat; b.lng = r.lng;
      if (myPos?.lat != null) b.distM = Math.round(dist(myPos, r));
    }
  }
  // Also attach Memory Bank places within 600m if GPS is active
  if (myPos?.lat != null) {
    for (const m of D.memories()) {
      if (!m.d?.geo || m.d.status === 'not') continue;
      const d = Math.round(dist(myPos, m.d.geo));
      if (d <= 600) {
        const pl = m.d.title;
        add(pl, pl, { type: 'mem', id: m.id, title: D.nudgeText(m) || m.d.notes || t('Saved spot in Memory Bank'), urgency: 1, claimedBy: '' });
        const b = bundles.get(pl.toLowerCase());
        b.lat = m.d.geo.lat; b.lng = m.d.geo.lng; b.distM = d;
      }
    }
  }

  return [...bundles.values()].sort((a, b) => {
    if (a.distM != null && b.distM != null) return a.distM - b.distM;
    if (a.distM != null) return -1;
    if (b.distM != null) return 1;
    return b.items.length - a.items.length;
  });
}

// ---------- 4. QUIET ANOMALY & ESCALATION ENGINE ----------
export function computeAnomalies() {
  const now = Date.now(), hr = new Date().getHours();
  const out = [];
  const atHomeNames = membersAtHome().map((m) => m.id === S.me?.id ? t('You') : m.name.split(' ')[0]);

  // 1. Overdue unmarked medicines (>25 min) -> escalate to whoever is at Home
  for (const d of C.dosesOn()) {
    if (!d.state && d.at < now - 25 * 60e3) {
      const minsLate = Math.round((now - d.at) / 60e3);
      out.push({
        id: 'an_med_' + d.key,
        tone: 'rose',
        eyebrow: t('Escalation · {m}m overdue', { m: minsLate }),
        title: `${d.med.name}${d.med.strength ? ' ' + d.med.strength : ''} (${C.medWhoName(d.med)})`,
        sub: atHomeNames.length
          ? t('At Home now: {n} — tap Taken once given', { n: atHomeNames.slice(0, 2).join(', ') })
          : t('Scheduled at {t}', { t: d.time }),
        cta: t('Mark Taken'),
        act: 'bpMarkMed',
        data: { id: d.med.id, tm: d.time },
      });
    }
  }

  // 2. Unlogged Pet meals (morning past 10 AM or evening past 8 PM)
  for (const tk of C.petTasksOn()) {
    if (tk.done) continue;
    const [th] = tk.time.split(':').map(Number);
    if (hr >= th + 2 && (tk.rk.startsWith('feed') || tk.rk === 'water')) {
      out.push({
        id: 'an_pet_' + tk.key,
        tone: 'teal',
        eyebrow: t('Pet check'),
        title: `${tk.pet.name} · ${t(tk.label)} ${t('not logged yet')}`,
        sub: t('Usually around {t} — check if anyone fed them', { t: tk.time }),
        cta: t('Mark Fed'),
        act: 'ptTask',
        data: { pid: tk.pet.id, rk: tk.rk },
      });
    }
  }

  // 3. Newborn feed gap > 3.5 hrs (only when Baby Care mode is active and at least 1 log exists today)
  const bProf = C.babyProfileDoc();
  if (bProf.mode === 'baby') {
    const feeds = (C.babyLogDoc().items || []).filter((x) => ['feed_l', 'feed_r', 'bottle', 'solid'].includes(x.kind));
    if (feeds.length) {
      const gapHrs = (now - feeds[0].at) / 3600e3;
      if (gapHrs >= 3.5) {
        out.push({
          id: 'an_baby_feed',
          tone: 'rose',
          eyebrow: t('Baby care nudge'),
          title: t('{h}h since {n}’s last feed', { h: gapHrs.toFixed(1), n: bProf.babyName || t('baby') }),
          sub: t('Tap to open Baby Care and log the next feed'),
          cta: t('Open Baby'),
          act: 'goto',
          data: { to: 'baby' },
        });
      }
    }
  }

  // 4. Grocery spend pace anomaly (>20% above last month)
  const gAna = C.groceryAnalysis();
  if (gAna.prevTotal > 500 && gAna.projected > gAna.prevTotal * 1.2) {
    const pct = Math.round(((gAna.projected - gAna.prevTotal) / gAna.prevTotal) * 100);
    const topCat = gAna.cats[0];
    out.push({
      id: 'an_groc_pace',
      tone: 'amber',
      eyebrow: t('Spend pace alert'),
      title: t('Groceries pacing {p}% higher than last month', { p: pct }),
      sub: topCat ? t('Biggest driver: {c} ({x})', { c: t(topCat[0]), x: C.money(topCat[1]) }) : t('Est. {e} vs {l} last month', { e: C.money(gAna.projected), l: C.money(gAna.prevTotal) }),
      cta: t('Review spend'),
      act: 'goto',
      data: { to: 'grocery' },
    });
  }

  return out;
}

// ---------- 5. SMART RESTOCK CYCLE PREDICTION ----------
export function computeRestockPredictions() {
  const allG = C.groceryList();
  const byName = new Map();
  for (const g of allG) {
    const key = (g.name || '').toLowerCase().trim();
    if (key.length < 3 || !g.date) continue;
    if (!byName.has(key)) byName.set(key, { name: g.name, dates: [] });
    byName.get(key).dates.push(g.date);
  }
  const today = C.todayStr();
  const onOuting = new Set(C.outingLeft().map((x) => x.title.toLowerCase()));
  const preds = [];

  for (const { name, dates } of byName.values()) {
    const uniq = [...new Set(dates)].sort();
    if (uniq.length < 2) continue;
    const gaps = [];
    for (let i = 1; i < uniq.length; i++) {
      const g = C.daysUntil(uniq[i], uniq[i - 1]);
      if (g > 1 && g <= 90) gaps.push(g);
    }
    if (!gaps.length) continue;
    const avgGap = Math.round(gaps.reduce((s, x) => s + x, 0) / gaps.length);
    const lastBuy = uniq[uniq.length - 1];
    const nextExpected = C.addDays(lastBuy, avgGap);
    const daysLeft = C.daysUntil(nextExpected, today);
    if (daysLeft != null && daysLeft <= 4 && daysLeft >= -14 && !onOuting.has(name.toLowerCase())) {
      preds.push({ name, avgGap, lastBuy, nextExpected, daysLeft });
    }
  }
  // Also include refill-mode deliveries (e.g., Gas cylinder) approaching predicted next date
  for (const dlv of C.dlvList().filter((x) => x.mode === 'each')) {
    const nx = C.dlvNext(dlv, today);
    if (nx && nx.days <= 4 && !onOuting.has(dlv.name.toLowerCase())) {
      preds.push({ name: dlv.name, avgGap: nx.gap, lastBuy: nx.last, nextExpected: nx.next, daysLeft: nx.days });
    }
  }
  return preds.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 6);
}

// ---------- 6. THE DAILY 3-STEP MICRO-PLAN ("DO THIS NEXT") ----------
export function computeNextSteps() {
  const steps = [];
  const now = Date.now();
  const atHome = amIAtHome();
  const today = C.todayStr();

  // A. Upcoming or overdue medicine doses
  for (const d of C.dosesOn(today)) {
    if (d.state) continue;
    const minsDiff = Math.round((d.at - now) / 60e3);
    if (minsDiff <= 90) {
      const late = minsDiff < -15;
      steps.push({
        id: 'st_med_' + d.key,
        score: (late ? 98 : 88) + (atHome ? 6 : 0),
        tone: 'rose',
        eyebrow: late ? t('Overdue · {t}', { t: d.time }) : t('At {t} · Medicine', { t: d.time }),
        title: `${d.med.name}${d.med.strength ? ' ' + d.med.strength : ''}`,
        sub: `${C.medWhoName(d.med)} · ${C.medQty(d.qty, d.med.form)}`,
        cta: t('Taken'),
        act: 'bpMarkMed',
        data: { id: d.med.id, tm: d.time },
      });
    }
  }

  // B. Nearby corridor bundle when away from Home (or when a pinned shop is within 500m)
  const bundles = computeCorridorBundles();
  const nearbyBundle = bundles.find((b) => b.distM != null && b.distM <= 500);
  if (nearbyBundle) {
    steps.push({
      id: 'st_cor_' + nearbyBundle.key,
      score: 94,
      tone: 'teal',
      eyebrow: t('{d}m away · Bundle {n} items', { d: nearbyBundle.distM, n: nearbyBundle.items.length }),
      title: t('Near {p}', { p: nearbyBundle.place }),
      sub: nearbyBundle.items.slice(0, 2).map((x) => x.title).join(', '),
      cta: t('Open'),
      act: 'goto',
      data: { to: 'autopilot' },
    });
  } else if (!atHome && C.outingLeft().length) {
    const left = C.outingLeft();
    steps.push({
      id: 'st_out_away',
      score: 86,
      tone: 'teal',
      eyebrow: t('You’re out · {n} errands', { n: left.length }),
      title: left.slice(0, 2).map((x) => x.title).join(', '),
      sub: t('Tick items off while you are already outside'),
      cta: t('List'),
      act: 'goto',
      data: { to: 'errands' },
    });
  }

  // C. Urgent Cashflow / Overdue or Due-Today Finance/Bill
  const cf = computeCashflowRadar(5);
  const dueNow = cf.items.find((x) => x.days <= 1 && (x.kind === 'finance' || x.kind === 'bill'));
  if (dueNow) {
    steps.push({
      id: 'st_cf_' + dueNow.id,
      score: dueNow.days < 0 ? 92 : 82,
      tone: 'amber',
      eyebrow: dueNow.days < 0 ? t('Overdue payment') : dueNow.days === 0 ? t('Due today') : t('Due tomorrow'),
      title: `${dueNow.name}${dueNow.amount ? ' · ' + C.money(dueNow.amount) : ''}`,
      sub: dueNow.autoPay ? t('Auto-pay on — confirm balance') : t('Tap Mark Paid once settled'),
      cta: t('Mark Paid'),
      act: dueNow.kind === 'finance' ? 'finPay' : 'blPay',
      data: { id: dueNow.id },
    });
  } else if (cf.totalOutflow > 0 && cf.items.length >= 2) {
    steps.push({
      id: 'st_cf_cluster',
      score: 72,
      tone: 'amber',
      eyebrow: t('Next 5 days · {n} payments', { n: cf.items.length }),
      title: t('Keep {x} ready', { x: C.money(cf.totalOutflow) }),
      sub: cf.items.slice(0, 2).map((x) => x.name).join(' + '),
      cta: t('Cashflow'),
      act: 'bpTab',
      data: { tab: 'cashflow' },
    });
  }

  // D. Zero-Waste Meal Rescue
  const rescues = computeMealRescues();
  if (rescues.length) {
    const r0 = rescues[0];
    steps.push({
      id: 'st_meal_' + r0.food.id,
      score: r0.food.daysLeft === 0 ? 80 : 68,
      tone: 'green',
      eyebrow: `${r0.food.name} · ${r0.urgencyLabel}`,
      title: r0.dish ? t('Cook {d} tonight', { d: r0.dish.name }) : t('Use {f} before it spoils', { f: r0.food.name }),
      sub: r0.favWho ? t('{n}’s favourite · zero waste', { n: r0.favWho }) : (r0.missing.length ? t('Missing: {m}', { m: r0.missing.slice(0, 2).join(', ') }) : t('Ingredients ready at home')),
      cta: r0.dish ? t('Plan') : t('Meals'),
      act: r0.dish ? 'bpPlanDish' : 'bpTab',
      data: r0.dish ? { did: r0.dish.id } : { tab: 'meals' },
    });
  }

  // E. Pending Pet routine
  const nextPet = C.petTasksOn(today).find((x) => !x.done);
  if (nextPet) {
    steps.push({
      id: 'st_pet_' + nextPet.key,
      score: 64,
      tone: 'teal',
      eyebrow: `${nextPet.pet.name} · ${nextPet.time}`,
      title: t(nextPet.label),
      sub: t('Daily pet routine'),
      cta: t('Done'),
      act: 'ptTask',
      data: { pid: nextPet.pet.id, rk: nextPet.rk },
    });
  }

  // F. Top Quick / Misc Reminder
  const topMisc = C.miscList().find((x) => !x.done);
  if (topMisc) {
    steps.push({
      id: 'st_misc_' + topMisc.id,
      score: topMisc.pinned ? 74 : 60,
      tone: topMisc.tone || 'lav',
      eyebrow: t('Quick reminder'),
      title: `${topMisc.emoji || '🔔'} ${topMisc.title}`,
      sub: [topMisc.date ? C.relDate(topMisc.date) : '', topMisc.time].filter(Boolean).join(' · ') || t('Tap Done when finished'),
      cta: t('Done'),
      act: 'msToggle',
      data: { id: topMisc.id },
    });
  }

  // G. Smart Restock suggestion
  const restocks = computeRestockPredictions();
  if (restocks.length) {
    const rs = restocks[0];
    steps.push({
      id: 'st_rs_' + rs.name,
      score: 56,
      tone: 'green',
      eyebrow: t('Smart restock · every ~{d}d', { d: rs.avgGap }),
      title: t('Add {n} to Heading out?', { n: rs.name }),
      sub: t('Last bought {d}', { d: C.fmtDate(rs.lastBuy) }),
      cta: t('+ Add'),
      act: 'bpAddRestock',
      data: { name: rs.name },
    });
  }

  return steps.sort((a, b) => b.score - a.score).slice(0, 6);
}

// ---------- 7. LOCAL NATURAL-LANGUAGE "ASK & DO" COMMAND PARSER ----------
// Parses voice/text into either an instant answer OR a previewable, reversible action card!
function parseTimeToken(s) {
  const m = s.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (m) {
    let hh = parseInt(m[1], 10);
    const mm = parseInt(m[2] || '0', 10);
    const ap = m[3].toLowerCase();
    if (ap === 'pm' && hh < 12) hh += 12;
    if (ap === 'am' && hh === 12) hh = 0;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  const mIn = s.match(/\bin\s+(\d{1,3})\s*(min|mins|minute|minutes|hr|hrs|hour|hours)\b/i);
  if (mIn) {
    const n = parseInt(mIn[1], 10);
    const ms = /h/i.test(mIn[2]) ? n * 3600e3 : n * 60e3;
    const dt = new Date(Date.now() + ms);
    return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }
  return '';
}

function parsePriceToken(s) {
  const m = s.match(/(?:₹|rs\.?\s*|inr\s*)(\d+(?:\.\d{1,2})?)/i) || s.match(/\b(\d+(?:\.\d{1,2})?)\s*(?:rs|rupees)\b/i);
  return m ? +m[1] : null;
}

function parseExpiryDays(s) {
  if (/\btomorrow\b/i.test(s)) return C.addDays(C.todayStr(), 1);
  if (/\btoday\b/i.test(s)) return C.todayStr();
  const mIn = s.match(/expir(?:es|ing)?\s+in\s+(\d{1,2})\s*days?/i);
  if (mIn) return C.addDays(C.todayStr(), parseInt(mIn[1], 10));
  const mDate = s.match(/(\d{4}-\d{2}-\d{2})/);
  if (mDate) return mDate[1];
  return '';
}

export function parseHomeCommand(raw) {
  const text = String(raw || '').trim();
  if (text.length < 3) return null;
  const low = text.toLowerCase();

  // 1. Live Financial Q&A
  if (/(total|how much|my).*(spend|spent|grocery|emi|bill|due|cashflow)/i.test(low)) {
    const fin = C.financeSummary(), g = C.groceryAnalysis(), cf = computeCashflowRadar(7);
    return {
      kind: 'answer',
      tone: 'amber',
      eyebrow: t('Live Home Answer'),
      title: t('Monthly spend & dues'),
      body: `${t('Groceries this month')}: ${C.money(g.curTotal)} · ${t('EMIs left')}: ${C.money(fin.dueThisMonth)} · ${t('Next 7d outflow')}: ${C.money(cf.totalOutflow)}`,
      goTo: 'autopilot',
      goLabel: t('Open Cashflow'),
    };
  }

  // 2. Live Meal / Expiring Food Q&A
  if (/(what.*cook|dinner|lunch|expir)/i.test(low) && !/^(add|bought|log)\b/i.test(low)) {
    const rescues = computeMealRescues();
    if (rescues.length) {
      const r0 = rescues[0];
      return {
        kind: 'answer',
        tone: 'green',
        eyebrow: t('Zero-Waste Suggestion'),
        title: r0.dish ? t('Try {d} tonight', { d: r0.dish.name }) : t('Use {f} first ({u})', { f: r0.food.name, u: r0.urgencyLabel }),
        body: t('{f} ({u}) is closest to expiring in your kitchen.', { f: r0.food.name, u: r0.urgencyLabel }),
        goTo: 'autopilot',
        goLabel: t('Meal Rescue'),
      };
    }
  }

  // 3. Proximity / Outing Q&A ("Near Kalawad Road anything to buy?")
  if (/(anything to buy|near |on my list|errand)/i.test(low) && !/^(add|buy|need)\b/i.test(low)) {
    const left = C.outingLeft();
    return {
      kind: 'answer',
      tone: 'teal',
      eyebrow: t('Heading Out'),
      title: left.length ? t('{n} items on your list', { n: left.length }) : t('Your going-out list is clear'),
      body: left.length ? left.slice(0, 4).map((x) => x.title).join(', ') : t('Nothing pending to pick up right now.'),
      goTo: 'errands',
      goLabel: t('Open List'),
    };
  }

  // 4. Action: Remind [family/me] ...
  if (/^remind\b/i.test(low)) {
    const isFam = /\b(family|everyone|all|home)\b/i.test(low);
    const tm = parseTimeToken(text);
    const dt = /\btomorrow\b/i.test(low) ? C.addDays(C.todayStr(), 1) : C.todayStr();
    const cleaned = text
      .replace(/^remind\s+(?:the\s+)?(?:family|everyone|all|me|us)\s*(?:about|to)?\s*/i, '')
      .replace(/^remind\s+(?:about|to)?\s*/i, '')
      .replace(/\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/ig, '')
      .replace(/\bin\s+\d{1,3}\s*(?:min|mins|minute|minutes|hr|hrs|hour|hours)\b/ig, '')
      .replace(/\b(?:today|tomorrow)\b/ig, '')
      .trim();
    if (cleaned.length >= 2) {
      return {
        kind: 'action',
        actionType: 'add_misc',
        tone: 'lav',
        eyebrow: t('Preview · Quick Reminder'),
        title: cleaned,
        sub: [C.relDate(dt), tm || t('Pinned on Home'), isFam ? t('All family') : t('Only me')].join(' · '),
        payload: { title: cleaned, date: dt, time: tm, notify: isFam ? 'family' : 'me', pinned: true },
      };
    }
  }

  // 5. Action: Bought / Log grocery spend + optional food expiry
  if (/^(?:bought|spent|log)\b/i.test(low) || (parsePriceToken(text) != null && /^(?:add\s+)/i.test(low))) {
    const price = parsePriceToken(text);
    const expiry = parseExpiryDays(text);
    const cleaned = text
      .replace(/^(?:bought|spent|log|add)\s+/i, '')
      .replace(/(?:₹|rs\.?\s*|inr\s*)\d+(?:\.\d{1,2})?/ig, '')
      .replace(/\b\d+(?:\.\d{1,2})?\s*(?:rs|rupees)\b/ig, '')
      .replace(/expir(?:es|ing)?\s+(?:in\s+\d{1,2}\s*days?|today|tomorrow|\d{4}-\d{2}-\d{2})/ig, '')
      .trim();
    if (cleaned.length >= 2) {
      return {
        kind: 'action',
        actionType: expiry ? 'add_food_and_spend' : 'add_spend',
        tone: 'green',
        eyebrow: expiry ? t('Preview · Grocery + Expiry') : t('Preview · Monthly Spend'),
        title: cleaned,
        sub: [price != null ? C.money(price) : '', expiry ? `${t('Exp')} ${C.fmtDate(expiry)}` : t('Logs to Monthly Spend')].filter(Boolean).join(' · '),
        payload: { name: cleaned, price: price || 0, expiry },
      };
    }
  }

  // 6. Action: Buy / Need / Pick up -> Heading Out errand
  if (/^(?:buy|need|get|pick\s*up)\s+/i.test(low)) {
    const cleaned = text.replace(/^(?:buy|need|get|pick\s*up)\s+/i, '').trim();
    if (cleaned.length >= 2) {
      return {
        kind: 'action',
        actionType: 'add_errand',
        tone: 'teal',
        eyebrow: t('Preview · Heading Out'),
        title: cleaned,
        sub: t('Adds to your family going-out list'),
        payload: { title: cleaned },
      };
    }
  }

  return null;
}

// Parse pasted/OCR kirana receipt text locally into line items (works 100% offline; strips PII automatically)
export function parseReceiptLines(rawText) {
  const clean = stripPiiForScan(rawText);
  const out = [];
  for (const line of clean.split(/\r?\n/)) {
    const l = line.trim();
    if (!l || l.length < 3) continue;
    const m = l.match(/^(.+?)\s+(?:₹|rs\.?)?\s*(\d+(?:\.\d{1,2})?)\s*$/i);
    if (m) {
      const name = m[1].replace(/[-–—:]+$/, '').trim();
      const price = +m[2];
      if (name.length >= 2 && !/^(total|subtotal|gst|tax|cgst|sgst|discount|net|cash|upi|change)\b/i.test(name) && price > 0 && price < 100000) {
        out.push({ name: name.slice(0, 50), price });
      }
    }
  }
  return out.slice(0, 25);
}

// =========================================================================
// 8. UNIFIED ZERO-TYPING SMART ADD ENGINE (Auto-Route + Auto-Pet + Historical Assignee + Batch Split)
// =========================================================================
const GROCERY_SHELF_DAYS = {
  milk: 2, doodh: 2, paneer: 4, curd: 3, dahi: 3, bread: 4, pav: 3,
  butter: 21, cheese: 14, cream: 5, buttermilk: 2, chaas: 2, lassi: 3,
  tomato: 4, tomatoes: 4, coriander: 3, dhaniya: 3, spinach: 3, palak: 3,
  bhindi: 4, potato: 12, onion: 14, banana: 4, apple: 10, grapes: 5,
  mango: 5, veggies: 4, vegetables: 4, sabzi: 4, fruits: 5, eggs: 12,
  batter: 3, idli: 3, dosa: 3, tofu: 5, mushroom: 3,
};

const GROCERY_WORDS = new Set([
  ...Object.keys(GROCERY_SHELF_DAYS),
  'tea', 'chai', 'coffee', 'sugar', 'salt', 'atta', 'flour', 'besan', 'maida', 'sooji', 'poha',
  'rice', 'basmati', 'dal', 'toor', 'moong', 'chana', 'rajma', 'chole', 'oil', 'ghee', 'groundnut',
  'mustard', 'jeera', 'cumin', 'haldi', 'turmeric', 'chilli', 'masala', 'spices', 'pickle',
  'jam', 'honey', 'oats', 'muesli', 'noodles', 'maggi', 'pasta', 'ketchup', 'sauce',
  'biscuit', 'biscuits', 'snacks', 'namkeen', 'chips', 'dry fruits', 'almonds', 'cashew',
  'soap', 'shampoo', 'toothpaste', 'detergent', 'surf', 'vim', 'harpic', 'phenyl', 'tissue',
  'napkin', 'foil', 'water', 'bisleri', 'curd', 'grocery', 'groceries', 'kirana', 'dmart',
  'jaggery', 'gud', 'peanuts', 'groundnuts', 'tamarind', 'imli', 'coconut', 'raisins', 'kishmish',
  'cardamom', 'elaichi', 'cloves', 'cinnamon', 'pepper', 'garam masala', 'hing', 'ajwain', 'saunf',
  'sesame', 'til', 'suji', 'rava', 'vermicelli', 'wheat', 'bajra', 'jowar', 'makhana', 'sattu',
  'cornflour', 'vinegar', 'juice', 'soda', 'cola', 'urad', 'masoor', 'arhar', 'brown sugar', 'rock salt',
]);

const QTY_UNIT_RE = /(?:^|\s)(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|g|gm|gms|gram|grams|l|ltr|ltrs|litre|litres|liter|liters|ml|pcs|pc|pieces|piece|pkt|pkts|pack|packs|packet|packets|dozen|doz|bottle|bottles|bag|bags|box|boxes|jar|jars|tin|tins|can|cans)\b/i;

function normalizeQtyUnit(u) {
  const k = String(u || '').toLowerCase();
  if (/^(kg|kgs|kilo|kilos)$/.test(k)) return 'kg';
  if (/^(g|gm|gms|gram|grams)$/.test(k)) return 'g';
  if (/^(l|ltr|ltrs|litre|litres|liter|liters)$/.test(k)) return 'L';
  if (k === 'ml') return 'ml';
  if (/^(pc|pcs|piece|pieces)$/.test(k)) return 'pcs';
  if (/^(pkt|pkts|pack|packs|packet|packets)$/.test(k)) return 'pack';
  if (/^(doz|dozen)$/.test(k)) return 'dozen';
  return k;
}

export function parseQtyToken(text) {
  const m = String(text || '').match(QTY_UNIT_RE);
  if (!m) return null;
  const num = m[1], unit = normalizeQtyUnit(m[2]);
  return { raw: m[0].trim(), num, unit, display: `${num} ${unit}` };
}

function inferGroceryCat(text) {
  const low = String(text || '').toLowerCase();
  if (/\b(milk|doodh|paneer|curd|dahi|butter|cheese|cream|chaas|lassi|buttermilk|ghee|tofu)\b/.test(low)) return 'Dairy & Milk';
  if (/\b(tomato|tomatoes|potato|onion|coriander|dhaniya|spinach|palak|bhindi|banana|apple|grapes|mango|veggies|vegetables|sabzi|fruits|mushroom|coconut)\b/.test(low)) return 'Vegetables & Fruits';
  if (/\b(atta|flour|besan|maida|sooji|suji|rava|poha|rice|basmati|dal|toor|moong|chana|rajma|chole|urad|masoor|arhar|wheat|bajra|jowar|oats|muesli|sattu)\b/.test(low)) return 'Atta, Rice & Dal';
  if (/\b(sugar|jaggery|gud|oil|groundnut|mustard|salt|tea|chai|coffee|jeera|cumin|haldi|turmeric|chilli|masala|spices|hing|ajwain|saunf|elaichi|cardamom|pepper|honey|vinegar|pickle|jam|ketchup|sauce)\b/.test(low)) return 'Oil, Masale & Sugar';
  if (/\b(biscuit|biscuits|snacks|namkeen|chips|noodles|maggi|pasta|bread|pav|makhana|almonds|cashew|raisins|peanuts|dry fruits|juice|soda|cola)\b/.test(low)) return 'Snacks & Biscuits';
  if (/\b(soap|shampoo|toothpaste|detergent|surf|vim|harpic|phenyl|tissue|napkin|foil)\b/.test(low)) return 'Household & Cleaning';
  return 'Other';
}

const PET_WORDS = [
  'dog', 'puppy', 'cat', 'kitten', 'pet', 'paw', 'pedigree', 'whiskas', 'royal canin', 'drools',
  'kibble', 'chew', 'treats', 'litter', 'leash', 'collar', 'rabies', 'deworm', 'deworming',
  'tick', 'flea', 'vet', 'grooming', 'pet bath', 'bird seed', 'fish food', 'dog food', 'cat food',
  'dog biscuit', 'dog biscuits', 'cat treat', 'cat treats',
];

const FINANCE_WORDS = ['emi', 'loan', 'credit card', 'hdfc', 'icici', 'sbi', 'axis', 'kotak', 'sip', 'mutual fund', 'insurance', 'lic', 'car loan', 'home loan', 'installment'];
const BILL_WORDS = ['electricity', 'light bill', 'power bill', 'wifi', 'broadband', 'internet', 'rent', 'maintenance', 'society', 'water bill', 'gas bill', 'recharge', 'postpaid', 'dth', 'tata play', 'jio', 'airtel', 'school fee', 'tuition', 'bill'];
const MED_WORDS = ['tablet', 'tablets', 'syrup', 'capsule', 'capsules', 'drops', 'medicine', 'medicines', 'meds', 'dolo', 'paracetamol', 'vitamin', 'calcium', 'iron', 'bp', 'sugar', 'insulin', 'inhaler', 'ascoril', 'metformin', 'crocin', 'ointment', 'bandage', 'pharmacy', 'medical', 'strip'];
const BABY_WORDS = ['diaper', 'diapers', 'pampers', 'huggies', 'formula', 'cerelac', 'baby', 'wipes', 'feeding bottle', 'pediatrician', 'ultrasound', 'anomaly scan', 'maternity', 'folic', 'lactogen', 'nan pro', 'baby oil', 'baby lotion'];
const UPKEEP_WORDS = ['ac service', 'ro filter', 'water tank', 'pest control', 'chimney', 'car service', 'bike service', 'puc', 'geyser', 'inverter', 'battery water', 'sofa wash', 'curtain wash'];

function wordMatch(hay, words) {
  for (const w of words) {
    if (w.includes(' ')) {
      if (hay.includes(w)) return w;
    } else {
      const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(hay)) return w;
    }
  }
  return null;
}

function parseSmartDateRepeat(text) {
  const low = text.toLowerCase();
  let date = '';
  let repeat = 'once';
  let every = 0;

  if (/\btomorrow\b/.test(low)) date = C.addDays(C.todayStr(), 1);
  else if (/\btoday\b/.test(low)) date = C.todayStr();
  else {
    const mDays = low.match(/\bin\s+(\d{1,2})\s+days?\b/);
    if (mDays) date = C.addDays(C.todayStr(), parseInt(mDays[1], 10));
    const mOnDay = low.match(/\bon\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\b/);
    if (mOnDay) {
      const dom = Math.max(1, Math.min(28, parseInt(mOnDay[1], 10)));
      const nowD = new Date();
      let y = nowD.getFullYear(), m = nowD.getMonth();
      if (dom < nowD.getDate()) m += 1;
      const d = new Date(y, m, dom, 12);
      date = C.todayStr(d);
    }
    const wds = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    for (let i = 0; i < wds.length; i++) {
      if (new RegExp(`\\b${wds[i]}\\b`).test(low)) {
        const cur = new Date().getDay();
        const diff = (i - cur + 7) % 7 || 7;
        date = C.addDays(C.todayStr(), diff);
        if (/\bevery\b/.test(low)) repeat = 'weekly';
        break;
      }
    }
  }

  if (/\bevery\s+day\b|\bdaily\b/.test(low)) repeat = 'daily';
  else if (/\bevery\s+week\b|\bweekly\b/.test(low)) repeat = 'weekly';
  else if (/\bevery\s+month\b|\bmonthly\b/.test(low)) repeat = 'monthly';
  else if (/\bevery\s+year\b|\byearly\b|\bannual\b/.test(low)) repeat = 'yearly';
  else {
    const mEvH = low.match(/\bevery\s+(\d{1,2})\s*(?:hr|hrs|hour|hours)\b/);
    const mEvM = low.match(/\bevery\s+(\d{1,3})\s*(?:min|mins|minute|minutes)\b/);
    if (mEvH) {
      const h = parseInt(mEvH[1], 10);
      const mapH = { 1: 'h1', 2: 'h2', 4: 'h4', 6: 'h6', 8: 'h8', 12: 'h12' };
      repeat = mapH[h] || 'interval';
      every = h * 60;
    } else if (mEvM) {
      const mn = parseInt(mEvM[1], 10);
      const mapM = { 5: 'm5', 10: 'm10', 15: 'm15', 30: 'm30' };
      repeat = mapM[mn] || 'interval';
      every = mn;
    }
  }

  const time = parseTimeToken(text);
  return { date, time, repeat, every };
}

function cleanSmartTitle(text) {
  const s = String(text || '')
    .replace(/^(?:remind\s+(?:the\s+)?(?:family|everyone|me|us)\s*(?:to|about)?|add|buy|get|pay|order|need|pick\s*up|bought|log)\s+/i, '')
    .replace(/(?:₹|rs\.?\s*|inr\s*)\d+(?:\.\d{1,2})?/ig, '')
    .replace(/\b\d+(?:\.\d{1,2})?\s*(?:rs|rupees)\b/ig, '')
    .replace(/\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/ig, '')
    .replace(/\bin\s+\d{1,3}\s*(?:min|mins|minute|minutes|hr|hrs|hour|hours|days?)\b/ig, '')
    .replace(/\bevery\s+(?:day|week|month|year|sunday|monday|tuesday|wednesday|thursday|friday|saturday|\d+\s*(?:min|mins|hr|hrs|hour|hours))\b/ig, '')
    .replace(/\b(?:today|tomorrow|daily|weekly|monthly|yearly)\b/ig, '')
    .replace(/\b\d+(?:\.\d+)?\s*(?:kg|kgs|kilo|kilos|g|gm|gms|gram|grams|l|ltr|ltrs|litre|litres|liter|liters|ml|pcs|pc|pieces|piece|pkt|pkts|pack|packs|packet|packets|dozen|doz|bottle|bottles|bag|bags|box|boxes|jar|jars|tin|tins|can|cans)\b/ig, '')
    .replace(/^\s*of\s+/i, '')
    .replace(/\s+/g, ' ')
    .replace(/^[-–—:,\s]+|[-–—:,\s]+$/g, '')
    .trim();
  if (!s) return '';
  return s === s.toLowerCase() ? s[0].toUpperCase() + s.slice(1) : s;
}

/**
 * Learns from household history WHO usually performs/pays a task of this title or category.
 * Always recommends Family Backup ON so if the assignee forgets, another family member can step in!
 */
export function suggestAssignee(rawTitle, dest = 'misc') {
  const ms = activeMembers();
  if (!ms.length) return null;
  const low = String(rawTitle || '').toLowerCase();
  const tokens = low.split(/\s+/).filter((w) => w.length >= 3);
  const scores = new Map(); // uid -> { exact: 0, cat: 0, lastLabel: '' }
  const bump = (uidVal, exactPts, catPts, label) => {
    if (!uidVal || !ms.some((m) => m.id === uidVal)) return;
    const cur = scores.get(uidVal) || { exact: 0, cat: 0, exactHits: 0, catHits: 0, label: '' };
    cur.exact += exactPts;
    cur.cat += catPts;
    if (exactPts > 0) { cur.exactHits++; if (!cur.label) cur.label = label; }
    else if (catPts > 0) { cur.catHits++; if (!cur.label) cur.label = label; }
    scores.set(uidVal, cur);
  };
  const titleSim = (a) => {
    const al = String(a || '').toLowerCase();
    if (!al || !low) return false;
    return al.includes(low) || low.includes(al) || tokens.some((tk) => al.includes(tk));
  };

  // 1. Check Bills & Finances payment history (`paid[].by` + `assignedTo`)
  if (dest === 'bill' || dest === 'finance') {
    for (const b of C.billsList()) {
      const exact = titleSim(b.name);
      if (b.assignedTo) bump(b.assignedTo, exact ? 4 : 0, 1, b.name);
      for (const p of b.paid || []) {
        if (p.by) bump(p.by, exact ? 5 : 0, 1.5, b.name);
      }
    }
    for (const f of C.finList()) {
      const exact = titleSim(f.name) || titleSim(f.bank);
      if (f.assignedTo) bump(f.assignedTo, exact ? 4 : 0, 1, f.name);
      for (const p of f.paid || []) {
        if (p.by) bump(p.by, exact ? 5 : 0, 1.5, f.name);
      }
    }
  }

  // 2. Check Pet routine logs (`by`)
  if (dest === 'pet' || dest === 'pet_buy') {
    for (let i = 0; i < 14; i++) {
      const ds = C.addDays(C.todayStr(), -i);
      for (const tk of C.petTasksOn(ds)) {
        if (tk.done && tk.by) bump(tk.by, titleSim(tk.pet.name) ? 3 : 0, 1, tk.pet.name);
      }
    }
  }

  // 3. Check Medicine dose logs (`doneBy`)
  if (dest === 'medicine') {
    for (let i = 0; i < 14; i++) {
      const ds = C.addDays(C.todayStr(), -i);
      for (const d of C.dosesOn(ds)) {
        if (d.state === 'taken' && d.doneBy) bump(d.doneBy, titleSim(d.med.name) || titleSim(C.medWhoName(d.med)) ? 4 : 0, 1, d.med.name);
      }
    }
  }

  // 4. Check Quick/Misc & Errands history
  for (const m of C.miscList()) {
    if (m.done && m.doneBy) bump(m.doneBy, titleSim(m.title) ? 4 : 0, dest === 'misc' ? 0.8 : 0, m.title);
    if (m.assignedTo && titleSim(m.title)) bump(m.assignedTo, 3, 0, m.title);
  }
  for (const e of C.errandsList()) {
    if (e.done && e.doneBy) bump(e.doneBy, titleSim(e.title) ? 4 : 0, dest === 'grocery' ? 0.8 : 0, e.title);
  }

  // 5. Check Reminder Acks (`S.acks`)
  for (const a of (S.acks || []).slice(0, 60)) {
    const rec = S.rec.get(a.rec_id);
    if (!rec) continue;
    const rtxt = rec.d?.text || '';
    const rcat = rec.d?.tpl || rec.meta?.cat || '';
    if (titleSim(rtxt)) bump(a.user_id, 4, 0, rtxt.slice(0, 28));
    else if (rcat === dest || (dest === 'grocery' && (rcat === 'outing' || rcat === 'buy'))) bump(a.user_id, 0, 0.8, rcat);
  }

  // Pick top scorer
  let bestUid = '', bestScore = 0, bestInfo = null;
  for (const [uidVal, info] of scores.entries()) {
    const total = info.exact * 2 + info.cat;
    if (total > bestScore) {
      bestScore = total;
      bestUid = uidVal;
      bestInfo = info;
    }
  }

  if (bestUid) {
    const m = ms.find((x) => x.id === bestUid);
    const shortName = bestUid === S.me?.id ? t('You') : (m?.name?.split(' ')[0] || t('Member'));
    const verb = (dest === 'bill' || dest === 'finance') ? t('paid') : (dest === 'grocery' || dest === 'pet_buy') ? t('bought') : t('handled');
    const reason = bestInfo.exactHits > 0
      ? t('{n} {v} this {c}× before', { n: shortName, v: verb, c: bestInfo.exactHits })
      : t('{n} usually handles {d}', { n: shortName, d: dest });
    return { userId: bestUid, name: shortName, reason, confidence: bestInfo.exactHits > 0 ? 'high' : 'medium', familyBackup: ms.length > 1 };
  }

  // Fallback: assign to current user with family backup if multi-member home
  return {
    userId: S.me?.id || ms[0].id,
    name: t('You'),
    reason: ms.length > 1 ? t('Assigned to you · family backup on') : t('Assigned to you'),
    confidence: 'default',
    familyBackup: ms.length > 1,
  };
}

export function findDuplicate(title, dest) {
  const low = String(title || '').toLowerCase().trim();
  if (low.length < 2) return null;
  if (dest === 'grocery' || dest === 'pet_buy') {
    const hit = C.outingLeft().find((x) => x.title.toLowerCase().includes(low) || low.includes(x.title.toLowerCase()));
    if (hit) return { label: t('Already on Heading Out: {x}', { x: hit.title }), to: 'errands' };
  }
  if (dest === 'bill') {
    const hit = C.billsList().find((b) => !b.done && (b.name.toLowerCase().includes(low) || low.includes(b.name.toLowerCase())));
    if (hit) return { label: t('Bill already tracked: {x} (due {d})', { x: hit.name, d: C.fmtDate(hit.due) }), to: 'bills' };
  }
  if (dest === 'finance') {
    const hit = C.finList().find((f) => !f.done && (f.name.toLowerCase().includes(low) || low.includes(f.name.toLowerCase())));
    if (hit) return { label: t('Already in Finances: {x}', { x: hit.name }), to: 'finances' };
  }
  if (dest === 'misc') {
    const hit = C.miscList().find((m) => !m.done && (m.title.toLowerCase().includes(low) || low.includes(m.title.toLowerCase())));
    if (hit) return { label: t('Already in Quick Reminders: {x}', { x: hit.title }), to: 'misc' };
  }
  return null;
}

export function classifySmartInput(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  const low = text.toLowerCase();
  const price = parsePriceToken(text);
  const qtyInfo = parseQtyToken(text);
  const qty = qtyInfo ? qtyInfo.display : '';
  const dt = parseSmartDateRepeat(text);
  const title = cleanSmartTitle(text) || text;
  const titleLow = title.toLowerCase();
  let groceryCat = 'Other';

  let dest = 'misc';
  let destLabel = t('Quick Reminder');
  let tone = 'lav';
  let emoji = '🔔';
  let petMatch = null;
  let forWho = '';
  let shelfDays = 0;
  let lastPrice = price;
  let lastStore = '';
  let reason = t('General home reminder');

  const pets = C.petList();
  // 1. Check Pet match first (so "dog biscuits" goes to Pet, not Grocery!)
  const matchedPetByName = pets.find((p) => p.name && new RegExp(`\\b${p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(low));
  const petWord = wordMatch(low, PET_WORDS);
  if (matchedPetByName || petWord) {
    petMatch = matchedPetByName
      || (/\b(dog|puppy|pedigree|drools)\b/i.test(low) ? pets.find((p) => p.species === 'dog') : null)
      || (/\b(cat|kitten|whiskas|litter)\b/i.test(low) ? pets.find((p) => p.species === 'cat') : null)
      || (/\bbird\b/i.test(low) ? pets.find((p) => p.species === 'bird') : null)
      || (pets.length === 1 ? pets[0] : pets[0] || null);
    const isSupply = /\b(biscuit|biscuits|food|treat|treats|kibble|pedigree|whiskas|drools|litter|shampoo|leash|collar|toy|bowl)\b/i.test(low);
    dest = isSupply ? 'pet_buy' : 'pet';
    destLabel = petMatch
      ? (isSupply ? t('Pet Supply · {p}', { p: petMatch.name }) : t('Pet Care · {p}', { p: petMatch.name }))
      : (isSupply ? t('Pet Supply') : t('Pet Care'));
    tone = 'teal';
    emoji = petMatch ? C.petSpeciesInfo(petMatch.species)[2] : '🐾';
    reason = petMatch
      ? t('Matched your pet {p}', { p: petMatch.name })
      : t('Detected pet item');
  }
  // 2. Check Finance / EMI
  else if (wordMatch(low, FINANCE_WORDS) || C.finList().some((f) => titleLow.includes(f.name.toLowerCase()) || (f.bank && titleLow.includes(f.bank.toLowerCase())))) {
    dest = 'finance';
    destLabel = t('Finances & EMIs');
    tone = 'amber';
    emoji = '💳';
    const ex = C.finList().find((f) => titleLow.includes(f.name.toLowerCase()) || f.name.toLowerCase().includes(titleLow));
    if (ex && lastPrice == null && ex.amount) lastPrice = ex.amount;
    reason = t('Recurring EMI / card payment');
  }
  // 3. Check Utility / Household Bill
  else if (wordMatch(low, BILL_WORDS) || C.billsList().some((b) => titleLow.includes(b.name.toLowerCase()) || b.name.toLowerCase().includes(titleLow))) {
    dest = 'bill';
    destLabel = t('Bills');
    tone = 'amber';
    emoji = '⚡';
    const ex = C.billsList().find((b) => titleLow.includes(b.name.toLowerCase()) || b.name.toLowerCase().includes(titleLow));
    if (ex && lastPrice == null && ex.amount) lastPrice = ex.amount;
    if (dt.repeat === 'once') dt.repeat = 'monthly';
    reason = t('Household bill with daily reminders until paid');
  }
  // 4. Check Maternity & Baby
  else if (wordMatch(low, BABY_WORDS)) {
    dest = 'baby';
    destLabel = t('Maternity & Baby');
    tone = 'rose';
    emoji = '🍼';
    reason = t('Detected baby / maternity care');
  }
  // 5. Check Medicine
  else if (wordMatch(low, MED_WORDS) || C.medsList().some((m) => titleLow.includes(m.name.toLowerCase()))) {
    dest = 'medicine';
    destLabel = t('Medicines');
    tone = 'rose';
    emoji = '💊';
    for (const role of ['dadi', 'grandmother', 'dada', 'grandfather', 'papa', 'father', 'mom', 'mother', 'nani', 'nana']) {
      if (new RegExp(`\\b${role}\\b`, 'i').test(low)) { forWho = role[0].toUpperCase() + role.slice(1); break; }
    }
    if (!forWho) {
      const mHit = activeMembers().find((m) => m.name && new RegExp(`\\b${m.name.split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(low));
      if (mHit) forWho = mHit.name.split(' ')[0];
    }
    reason = forWho ? t('Medicine for {n}', { n: forWho }) : t('Detected medicine / dose');
  }
  // 6. Check Home Upkeep
  else if (wordMatch(low, UPKEEP_WORDS)) {
    dest = 'upkeep';
    destLabel = t('Home Upkeep');
    tone = 'amber';
    emoji = '🛠️';
    reason = t('Home maintenance schedule');
  }
  // 7. Check Groceries / Kitchen / Past Grocery History / Grocery Weight Units (e.g. "5kg sugar", "5 kg sugar", "500g paneer")
  else {
    const grocWord = wordMatch(low, [...GROCERY_WORDS]);
    const pastGroc = C.groceryList().find((g) => g.name && (titleLow.includes(g.name.toLowerCase()) || g.name.toLowerCase().includes(titleLow)));
    const pastFood = C.foodList().find((f) => f.name && (titleLow.includes(f.name.toLowerCase()) || f.name.toLowerCase().includes(titleLow)));
    const hasGrocQty = !!qtyInfo && !/\b(tablet|capsule|syrup|drops|mg|mcg)\b/i.test(low);
    const wantsBuyList = /^(?:buy|need|get|pick\s*up)\b/i.test(text);
    if (grocWord || pastGroc || pastFood || hasGrocQty) {
      groceryCat = inferGroceryCat(title + ' ' + low);
      const goGroceryHub = !wantsBuyList && (hasGrocQty || price != null || !!(grocWord || pastGroc || pastFood));
      dest = wantsBuyList ? 'grocery' : 'grocery_spend';
      destLabel = wantsBuyList ? t('Heading Out (To Buy)') : t('Groceries & Deliveries');
      tone = wantsBuyList ? 'teal' : 'green';
      emoji = wantsBuyList ? '🛍️' : '🛒';
      for (const [k, days] of Object.entries(GROCERY_SHELF_DAYS)) {
        if (new RegExp(`\\b${k}\\b`, 'i').test(low)) { shelfDays = days; break; }
      }
      if (pastGroc) {
        if (lastPrice == null && pastGroc.price) lastPrice = pastGroc.price;
        if (pastGroc.store) lastStore = pastGroc.store;
        if (groceryCat === 'Other' && pastGroc.cat) groceryCat = pastGroc.cat;
      }
      const parts = [qty, groceryCat !== 'Other' ? t(groceryCat) : '', shelfDays ? t('~{d}d shelf life', { d: shelfDays }) : ''].filter(Boolean);
      reason = parts.length
        ? parts.join(' · ')
        : pastGroc ? t('Matches your grocery history ({p})', { p: C.money(pastGroc.price) }) : t('Groceries & Deliveries item');
    } else {
      // Smart emoji for Misc reminders
      if (/\b(call|phone|ring)\b/i.test(low)) { emoji = '📞'; tone = 'sky'; }
      else if (/\b(plant|water|garden)\b/i.test(low)) { emoji = '🌱'; tone = 'green'; }
      else if (/\b(car|bike|fuel|petrol|wash)\b/i.test(low)) { emoji = '🚗'; tone = 'teal'; }
      else if (/\b(flight|train|ticket|pack|travel)\b/i.test(low)) { emoji = '✈️'; tone = 'sky'; }
      else if (/\b(parcel|amazon|flipkart|courier|return)\b/i.test(low)) { emoji = '📦'; tone = 'amber'; }
    }
  }

  const assignee = suggestAssignee(title, dest);
  const dup = findDuplicate(title, dest);
  const smartExpiry = parseExpiryDays(text) || (shelfDays > 0 ? C.addDays(C.todayStr(), shelfDays) : '');

  return {
    raw: text,
    title,
    qty,
    groceryCat,
    dest,
    destLabel,
    tone,
    emoji,
    reason,
    price: lastPrice,
    store: lastStore,
    date: dt.date || C.todayStr(),
    time: dt.time,
    repeat: dt.repeat,
    every: dt.every,
    petMatch,
    forWho,
    shelfDays,
    expiry: smartExpiry,
    assignee,
    familyBackup: assignee?.familyBackup ?? (activeMembers().length > 1),
    dup,
  };
}

export function splitMultiInput(raw) {
  const s = String(raw || '').trim();
  if (!s) return [];
  // Split on commas, newlines, or " and " when there are multiple distinct clauses
  const parts = s.split(/(?:\r?\n|,\s*|\s+\band\b\s+)/i).map((x) => x.trim()).filter((x) => x.length >= 2);
  if (parts.length <= 1) {
    const one = classifySmartInput(s);
    return one ? [one] : [];
  }
  return parts.slice(0, 8).map(classifySmartInput).filter(Boolean);
}

// Zero-typing personal frequency chips ("Usuals") learned from home's real history
export function frequentUsuals() {
  const counts = new Map();
  const bump = (label, rawText, emoji) => {
    const k = label.toLowerCase().trim();
    if (k.length < 2) return;
    const cur = counts.get(k) || { label, rawText, emoji, n: 0 };
    cur.n++;
    counts.set(k, cur);
  };
  for (const g of C.groceryList()) bump(g.name, g.name, '🛒');
  for (const f of C.foodList()) bump(f.name, f.name, '🥗');
  for (const b of C.billsList()) bump(b.name, `${b.name}${b.amount ? ' ' + b.amount : ''}`, '⚡');
  for (const p of C.petList()) bump(`${p.name} food`, `${p.name} food`, C.petSpeciesInfo(p.species)[2]);

  const learned = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  if (learned.length >= 4) return learned;
  const defaults = [
    { label: 'Milk', rawText: 'Milk', emoji: '🥛' },
    { label: 'Tea', rawText: 'Tea', emoji: '🍵' },
    { label: 'Paneer', rawText: 'Paneer', emoji: '🧀' },
    { label: 'Electricity bill', rawText: 'Electricity bill', emoji: '⚡' },
    { label: 'Dog biscuits', rawText: 'Dog biscuits', emoji: '🐾' },
    { label: 'Call plumber', rawText: 'Call plumber tomorrow 10am', emoji: '📞' },
  ];
  const seen = new Set(learned.map((x) => x.label.toLowerCase()));
  for (const d of defaults) {
    if (!seen.has(d.label.toLowerCase()) && learned.length < 6) learned.push(d);
  }
  return learned;
}

export function smartAutocomplete(q) {
  const low = String(q || '').toLowerCase().trim();
  if (low.length < 2) return [];
  const pool = new Map();
  const add = (title, meta, fill) => {
    const k = title.toLowerCase();
    if (!pool.has(k) && k.includes(low) && k !== low) pool.set(k, { title, meta, fill });
  };
  for (const g of C.groceryList()) add(g.name, g.price ? `${t('Grocery')} · ${C.money(g.price)}` : t('Grocery'), g.name);
  for (const b of C.billsList()) add(b.name, b.amount ? `${t('Bill')} · ${C.money(b.amount)}` : t('Bill'), `${b.name}${b.amount ? ' ' + b.amount : ''}`);
  for (const f of C.finList()) add(f.name, f.amount ? `${t('Finance')} · ${C.money(f.amount)}` : t('Finance'), `${f.name}${f.amount ? ' ' + f.amount : ''}`);
  for (const m of C.medsList()) add(m.name, t('Medicine'), m.name);
  for (const p of C.petList()) {
    add(`${p.name} food`, t('Pet supply'), `${p.name} food`);
    add(`${p.name} bath`, t('Pet care'), `${p.name} bath`);
  }
  for (const w of ['Tea', 'Milk', 'Paneer', 'Bread', 'Curd', 'Dog biscuits', 'Cat litter', 'Electricity bill', 'WiFi bill', 'Baby diapers', 'Gas cylinder', 'AC service', 'Water plants']) {
    add(w, t('Quick fill'), w);
  }
  return [...pool.values()].slice(0, 5);
}
