import './orbital.js';
import { S, boot, emit, toast, refreshMe, syncRecords, loadMessages, loadAcks, loadLive, loadInfo, connectWs, firstName, joinWithLink } from './state.js';
import { A, views, render, wire, go } from './ui.js';
import { t } from './i18n.js';
import { kv } from './db.js';
import { syncPrefs, ensurePushSynced } from './push.js';
import './views/auth.js'; import './views/home.js'; import './views/rooms.js'; import './views/family.js'; import './views/chat.js'; import './views/memory.js'; import './views/plans.js'; import './views/invite.js'; import './views/settings.js';
import './views/care.js'; import './views/care_finance.js'; import './views/care_staff.js'; import './views/care_meds.js'; import './views/care_errands.js'; import './views/care_bills.js'; import './views/care_more.js';
import './views/care_misc.js'; import './views/care_pets.js'; import './views/care_baby.js'; import './views/care_pulse.js'; import './views/care_autopilot.js'; import './views/smart_add.js'; import './views/family_journeys.js'; import './views/care_life.js'; import './views/care_life_more.js';
import { installLinkButtons, stripUrlsForPreview } from './chat_links.js';
import { installMotion } from './motion.js';
// Rebrand any leftover "Kahan Hai" text nodes (e.g. first login/auth/boot screens) to "Loci"
const BRAND_RE = /\bKahan\s*[-–]?\s*Hai\b|कहाँ\s*है/gi;
function rebrandHtmlText(html) {
  if (typeof html !== 'string' || !BRAND_RE.test(html)) return html;
  BRAND_RE.lastIndex = 0;
  const parts = html.split(/(<[^>]+>)/g);
  let skip = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p) continue;
    if (p[0] === '<') {
      const mo = p.match(/^<(script|style|textarea|input)\b/i);
      const mc = p.match(/^<\/(script|style|textarea)\b/i);
      if (mo && !/\/>$/.test(p) && mo[1].toLowerCase() !== 'input' && !skip) skip = mo[1].toLowerCase();
      else if (mc && mc[1].toLowerCase() === skip) skip = '';
      continue;
    }
    if (!skip) parts[i] = p.replace(BRAND_RE, 'Loci');
  }
  return parts.join('');
}
function rebrandDomNode(root) {
  if (!root || typeof document === 'undefined') return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const p = n.parentElement;
    if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.tagName === 'TEXTAREA' || p.tagName === 'INPUT' || p.isContentEditable) continue;
    if (BRAND_RE.test(n.nodeValue || '')) {
      BRAND_RE.lastIndex = 0;
      n.nodeValue = n.nodeValue.replace(BRAND_RE, 'Loci');
    }
  }
  if (BRAND_RE.test(document.title || '')) {
    BRAND_RE.lastIndex = 0;
    document.title = document.title.replace(BRAND_RE, 'Loci');
  }
}
for (const vk of Object.keys(views)) {
  const fn = views[vk];
  if (typeof fn !== 'function') continue;
  views[vk] = function (...args) {
    const res = fn.apply(this, args);
    if (res && typeof res.html === 'string') res.html = rebrandHtmlText(res.html);
    if (res && typeof res.title === 'string') { BRAND_RE.lastIndex = 0; res.title = res.title.replace(BRAND_RE, 'Loci'); }
    return res;
  };
}
if (typeof document !== 'undefined') {
  const mo = new MutationObserver(() => rebrandDomNode(document.getElementById('root') || document.body));
  const attachMo = () => {
    const target = document.getElementById('root') || document.body;
    if (target) { rebrandDomNode(target); mo.observe(target, { childList: true, subtree: true }); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attachMo, { once: true });
  else attachMo();
}

import { isCaregiverActive } from './care.js';
for (const vk of Object.keys(views)) {
  if (vk === 'caregiver' || vk === 'emergency') continue;
  const orig = views[vk];
  if (typeof orig !== 'function') continue;
  views[vk] = function (...args) {
    if (isCaregiverActive()) return views.caregiver();
    return orig.apply(this, args);
  };
}
installLinkButtons();
installMotion();

const handledAids = new Set();

views.join = (p) => {
  const code = p[0]; if (code && code.includes('.')) {
    sessionStorage.setItem('kh.invite', code);
    setTimeout(async () => { try { sessionStorage.removeItem('kh.invite'); await joinWithLink(code); toast(t('Asked to join. Waiting for a yes.')); } catch (e) { toast(e.message); } go('home', true); }, 0);
  }
  return views.home();
};

async function applyNotifAction(act, p, aid) {
  if (aid) {
    if (handledAids.has(aid)) return;
    handledAids.add(aid);
  }
  // 1. Handle snooze from push notification cleanly (do NOT mark as acked!)
  const nowTs = Date.now();
  if (act === 'snooze') {
    const until = Number(p?.until) || (nowTs + (Number(p?.mins) || 10) * 60e3);
    if (p?.id) {
      const rec = S.rec.get(p.id);
      if (rec) { rec.ackedAt = null; rec.nagAt = until; rec.meta = { ...(rec.meta || {}), snoozedUntil: until, snoozedBy: S.me?.id || '' }; }
      const sr = S.sealed.get(p.id);
      if (sr) { sr.acked_at = null; sr.nag_at = until; sr.meta = { ...(sr.meta || {}), snoozedUntil: until, snoozedBy: S.me?.id || '' }; }
    }
    emit();
    const { clock } = await import('./util.js');
    toast(t('Snoozed until {t}', { t: clock(until) }));
    return;
  }
  // 2. Optimistic immediate update so Home screen removes completed reminder on the very first frame
  if (p?.id) {
    const rec = S.rec.get(p.id);
    if (rec) { rec.ackedAt = nowTs; rec.ackedBy = S.me?.id || ''; rec.nagAt = null; if (rec.meta) { delete rec.meta.snoozedUntil; delete rec.meta.snoozedBy; } }
    S.acks = [{ rec_id: p.id, user_id: S.me?.id, at: nowTs }, ...(S.acks || []).filter((a) => !(a.rec_id === p.id && a.user_id === S.me?.id))];
    emit();
  }
  const C = await import('./care.js');
  const rec = p?.id ? S.rec.get(p.id) : null;
  const medId = p?._medId || rec?.d?.medId || '';
  const medTime = p?._medTime || rec?.d?.medTime || '';
  const finId = p?._finId || rec?.d?.finId || '';
  const billId = p?._billId || rec?.d?.billId || '';
  const todoId = p?._todoId || rec?.d?.todoId || '';
  const locRemId = p?._locRemId || '';
  const miscId = p?._miscId || rec?.d?.miscId || '';
  const petCareId = p?._petCareId || rec?.d?.petCareId || '';

  if ((act === 'med_taken' || act === 'med_skip') && medId && medTime) {
    await C.doseMark(medId, medTime, C.todayStr(), act === 'med_taken' ? 'taken' : 'skipped', { skipPushSync: true }).catch(() => {});
    if (p?.id) await C.ackCarePushById(p.id).catch(() => {});
    toast(act === 'med_taken' ? t('Medicine marked taken') : t('Medicine skipped'));
  } else if (act === 'bill_paid' && finId) {
    await C.payFinance(finId).catch(() => {});
    toast(t('Marked paid! Next month scheduled'));
  } else if (act === 'bill_paid' && billId) {
    await C.payBill(billId).catch(() => {});
    toast(t('Bill marked paid!'));
  } else if (act === 'loc_done' && locRemId) {
    await C.completeLocRem(locRemId, true).catch(() => {});
    toast(t('Place reminder completed!'));
  } else if ((act === 'done' || act === 'bought') && miscId) {
    await C.completeMisc(miscId).catch(() => {});
    toast(t('Marked done'));
  } else if ((act === 'done' || act === 'bought') && petCareId) {
    await C.completePetCareItem(petCareId).catch(() => {});
    toast(t('Pet care marked done'));
  } else if ((act === 'done' || act === 'bought') && todoId) {
    await C.completeTodo(todoId).catch(() => {});
    toast(t('Marked done'));
  } else if (act === 'done' || act === 'bought') {
    if (p?.id) await C.ackCarePushById(p.id).catch(() => {});
    toast(act === 'bought' ? t('Marked bought') : t('Marked done'));
  }
  emit();
}

async function flushQueuedNotifActions() {
  if (S.stage !== 'ready' || !S.hid) return;
  const q = await kv.get('pendingNotifActions').catch(() => null);
  if (!Array.isArray(q) || !q.length) return;
  await kv.del('pendingNotifActions').catch(() => {});
  for (const item of q) await applyNotifAction(item.act, item.data || {}, item.aid).catch(() => {});
}

async function start() {
  wire(); render();
  try { await boot(); } catch (e) { console.error(e); S.stage = 'out'; }
  render();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  if (S.stage === 'ready') {
    const Cmod = await import('./care.js');
    if (Cmod.isCaregiverActive()) go('caregiver', true);
    syncPrefs(); ensurePushSynced();
    Cmod.syncDailyPlanReminder?.().catch(() => {});
    import('./journey.js').then((Jmod) => Jmod.startJourneyMonitor()).catch(() => {});
    await flushQueuedNotifActions();
    const curHash = location.hash || '';
    if (curHash.includes('plan=1')) {
      const { openSheet } = await import('./ui.js');
      openSheet('planDay');
    } else if (curHash.includes('checkin=')) {
      const cid = decodeURIComponent((curHash.split('checkin=')[1] || '').split('&')[0]);
      const { openSheet } = await import('./ui.js');
      if (cid) openSheet('checkin', { id: cid });
    } else if (curHash.includes('notif=')) {
      const { openSheet } = await import('./ui.js');
      openSheet('bell');
    }
  }
  emit();
}

let lastRefreshAt = 0;
const refreshAll = async (force = false) => {
  if (S.stage !== 'ready' || !S.hid) return;
  const nowTs = Date.now();
  if (!force && nowTs - lastRefreshAt < 1200) {
    await flushQueuedNotifActions();
    return;
  }
  lastRefreshAt = nowTs;
  if (!S.ws || S.ws.readyState > 1) connectWs();
  await flushQueuedNotifActions();
  await Promise.all([syncRecords(), loadMessages(), loadAcks(), loadLive(), loadInfo()].map((p) => p.catch(() => {})));
  await flushQueuedNotifActions();
  ensurePushSynced();
  emit();
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshAll(); });
window.addEventListener('focus', () => refreshAll());
window.addEventListener('pageshow', () => refreshAll());
window.addEventListener('online', () => { S.offline = false; emit(); refreshAll(true); });
window.addEventListener('offline', () => { S.offline = true; emit(); });
window.addEventListener('kh:msg', async (e) => {
  const m = e.detail; if (m.u === S.me?.id || document.visibilityState !== 'visible' || (location.hash || '').startsWith('#/chat')) return;
  const CS = await import('./chat_store.js').catch(() => null);
  if (CS?.isMuted('family')) return;
  const d = m.d || {};
  const txt = d.k === 'text' ? stripUrlsForPreview(d.t)
    : d.k === 'voice' ? '' + t('Voice note')
    : d.k === 'photo' ? (d.viewOnce ? '① ' + t('View once photo') : '' + (d.cap || t('Photo')))
    : d.k === 'file' ? '' + (d.name || t('Document'))
    : d.k === 'poll' ? '' + (d.q || t('Poll'))
    : d.k === 'loc' ? '' + (d.place || t('Location'))
    : d.k === 'sticker' ? `${d.emoji || ''} ${d.label || ''}`
    : d.k === 'call' ? `${d.video ? '' : ''} ${d.label || t('Family Call')}`
    : '';
  if (txt) toast(`${firstName(m.u)}: ${txt.slice(0, 80)}`, 4200);
});
window.addEventListener('kh:due', async (e) => {
  await syncRecords().catch(() => {});
  const rec = S.rec.get(e.detail?.id);
  const txt = rec?.d?.text || rec?.d?.title || '';
  if (txt) toast(`${t('Reminder')}: ${txt}`, 6000);
});
navigator.serviceWorker?.addEventListener('message', async (e) => {
  if (e.data?.notifAction) {
    await applyNotifAction(e.data.notifAction, e.data.data || {}, e.data.aid);
    // Remove handled aid from queue if present
    if (e.data.aid) {
      const q = await kv.get('pendingNotifActions').catch(() => null);
      if (Array.isArray(q)) {
        const rest = q.filter((x) => x.aid !== e.data.aid);
        if (rest.length) await kv.set('pendingNotifActions', rest).catch(() => {});
        else await kv.del('pendingNotifActions').catch(() => {});
      }
    }
    refreshAll(true).catch(() => {});
    return;
  }
  if (!e.data?.go) return;
  const target = e.data.go;
  await refreshAll(true).catch(() => {});
  go(target);
  if (target.includes('plan=1')) {
    const { openSheet } = await import('./ui.js');
    openSheet('planDay');
  } else if (target.includes('checkin=')) {
    const cid = decodeURIComponent((target.split('checkin=')[1] || '').split('&')[0]);
    const { openSheet } = await import('./ui.js');
    if (cid) openSheet('checkin', { id: cid });
  } else if (target.includes('notif=')) {
    const { openSheet } = await import('./ui.js');
    openSheet('bell');
  }
});
// Keep countdowns, snooze timers, and relative times live while the app is open
setInterval(() => {
  if (document.visibilityState !== 'visible' || S.stage !== 'ready' || !S.hid) return;
  const nowTs = Date.now();
  let wokeAny = false, hasActive = false;
  for (const r of S.rec.values()) {
    if (r.kind !== 'reminder') continue;
    const su = Number(r.meta?.snoozedUntil || 0);
    if (su > 0 && su <= nowTs) {
      delete r.meta.snoozedUntil;
      delete r.meta.snoozedBy;
      r.firedAt = nowTs;
      wokeAny = true;
    } else if (su > nowTs || (r.firedAt && !r.ackedAt)) {
      hasActive = true;
    }
  }
  const ae = document.activeElement;
  const typingNow = !!(ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable));
  if (wokeAny) {
    if (!typingNow) emit();
    syncRecords().catch(() => {});
  } else if (hasActive && !typingNow) {
    emit();
  }
}, 15000);

try { document.title = 'Loci'; } catch {}
if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') window.__S = S;
start();
