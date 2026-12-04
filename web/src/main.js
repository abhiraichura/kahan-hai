import { S, boot, emit, toast, refreshMe, syncRecords, loadMessages, loadAcks, loadLive, loadInfo, connectWs, firstName, joinWithLink } from './state.js';
import { A, views, render, wire, go } from './ui.js';
import { t } from './i18n.js';
import { kv } from './db.js';
import { syncPrefs, ensurePushSynced } from './push.js';
import './views/auth.js'; import './views/home.js'; import './views/rooms.js'; import './views/family.js'; import './views/chat.js'; import './views/memory.js'; import './views/plans.js'; import './views/invite.js'; import './views/settings.js';
import './views/care.js'; import './views/care_finance.js'; import './views/care_staff.js'; import './views/care_meds.js'; import './views/care_errands.js'; import './views/care_bills.js'; import './views/care_more.js';

views.join = (p) => {
  const code = p[0]; if (code && code.includes('.')) {
    sessionStorage.setItem('kh.invite', code);
    setTimeout(async () => { try { sessionStorage.removeItem('kh.invite'); await joinWithLink(code); toast(t('Asked to join. Waiting for a yes.')); } catch (e) { toast(e.message); } go('home', true); }, 0);
  }
  return views.home();
};

async function applyNotifAction(act, p) {
  const C = await import('./care.js');
  if ((act === 'med_taken' || act === 'med_skip') && p._medId && p._medTime) {
    await C.doseMark(p._medId, p._medTime, C.todayStr(), act === 'med_taken' ? 'taken' : 'skipped').catch(() => {});
    toast(act === 'med_taken' ? t('Medicine marked taken') : t('Medicine skipped'));
  } else if (act === 'bill_paid' && p._finId) {
    await C.payFinance(p._finId).catch(() => {});
    toast(t('Marked paid! Next month scheduled'));
  } else if (act === 'bill_paid' && p._billId) {
    await C.payBill(p._billId).catch(() => {});
    toast(t('Bill marked paid!'));
  } else if (act === 'loc_done' && p._locRemId) {
    await C.completeLocRem(p._locRemId, true).catch(() => {});
    toast(t('Place reminder completed!'));
  } else if ((act === 'done' || act === 'bought') && p._todoId) {
    await C.completeTodo(p._todoId).catch(() => {});
    toast(t('Marked done'));
  } else if (act === 'done' || act === 'bought') {
    toast(act === 'bought' ? t('Marked bought') : t('Marked done'));
  }
}

async function flushQueuedNotifActions() {
  if (S.stage !== 'ready' || !S.hid) return;
  const q = await kv.get('pendingNotifActions').catch(() => null);
  if (!Array.isArray(q) || !q.length) return;
  await kv.del('pendingNotifActions').catch(() => {});
  for (const item of q) await applyNotifAction(item.act, item.data || {}).catch(() => {});
}

async function start() {
  wire(); render();
  try { await boot(); } catch (e) { console.error(e); S.stage = 'out'; }
  render();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  if (S.stage === 'ready') {
    syncPrefs(); ensurePushSynced();
    await flushQueuedNotifActions();
    if ((location.hash || '').includes('notif=')) {
      const { openSheet } = await import('./ui.js');
      openSheet('bell');
    }
  }
  emit();
}
const refreshAll = async () => {
  if (S.stage !== 'ready' || !S.hid) return;
  if (!S.ws || S.ws.readyState > 1) connectWs();
  await Promise.all([syncRecords(), loadMessages(), loadAcks(), loadLive(), loadInfo()].map((p) => p.catch(() => {})));
  await flushQueuedNotifActions();
  ensurePushSynced();
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshAll(); });
window.addEventListener('online', () => { S.offline = false; emit(); refreshAll(); });
window.addEventListener('offline', () => { S.offline = true; emit(); });
window.addEventListener('kh:msg', (e) => {
  const m = e.detail; if (m.u === S.me?.id || document.visibilityState !== 'visible' || (location.hash || '').startsWith('#/chat')) return;
  const d = m.d || {}, txt = d.k === 'text' ? d.t : d.k === 'voice' ? t('Voice note') : d.k === 'photo' ? t('Photo') : d.k === 'poll' ? d.q : '';
  if (txt) toast(`${firstName(m.u)}: ${txt.slice(0, 80)}`, 4200);
});
window.addEventListener('kh:due', async (e) => {
  await syncRecords().catch(() => {});
  const rec = S.rec.get(e.detail?.id);
  const txt = rec?.d?.text || rec?.d?.title || t('You have a reminder');
  toast(`${t('Reminder')}: ${txt}`, 6000);
});
navigator.serviceWorker?.addEventListener('message', async (e) => {
  if (e.data?.notifAction) {
    await refreshAll().catch(() => {});
    await applyNotifAction(e.data.notifAction, e.data.data || {});
    return;
  }
  if (!e.data?.go) return;
  const target = e.data.go;
  await refreshAll().catch(() => {});
  go(target);
  if (target.includes('notif=')) {
    const { openSheet } = await import('./ui.js');
    openSheet('bell');
  }
});
if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') window.__S = S;
start();
