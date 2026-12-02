// Kahan Hai: start-up. Boot, draw, listen, keep the app fresh.
import { S, boot, emit, toast, refreshMe, syncRecords, loadMessages, loadAcks, loadLive, loadInfo, connectWs, firstName, joinWithLink } from './state.js';
import { A, views, render, wire, go } from './ui.js';
import { t } from './i18n.js';
import { syncPrefs } from './push.js';
import './views/auth.js'; import './views/home.js'; import './views/rooms.js'; import './views/family.js'; import './views/chat.js'; import './views/memory.js'; import './views/plans.js'; import './views/invite.js'; import './views/settings.js';

// an invite link opened by someone who already has a home
views.join = (p) => {
  const code = p[0]; if (code && code.includes('.')) {
    sessionStorage.setItem('kh.invite', code);
    setTimeout(async () => { try { sessionStorage.removeItem('kh.invite'); await joinWithLink(code); toast(t('Asked to join. Waiting for a yes.')); } catch (e) { toast(e.message); } go('home', true); }, 0);
  }
  return views.home();
};

async function start() {
  wire(); render();
  try { await boot(); } catch (e) { console.error(e); S.stage = 'out'; }
  render();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (S.stage === 'ready') syncPrefs();
  emit();
}
// keep things fresh when the phone comes back
const refreshAll = async () => {
  if (S.stage !== 'ready' || !S.hid) return;
  if (!S.ws || S.ws.readyState > 1) connectWs();
  await Promise.all([syncRecords(), loadMessages(), loadAcks(), loadLive(), loadInfo()].map((p) => p.catch(() => {})));
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshAll(); });
window.addEventListener('online', () => { S.offline = false; emit(); refreshAll(); });
window.addEventListener('offline', () => { S.offline = true; emit(); });
window.addEventListener('kh:msg', (e) => {
  const m = e.detail; if (m.u === S.me?.id || document.visibilityState !== 'visible' || (location.hash || '').startsWith('#/chat')) return;
  const d = m.d || {}, txt = d.k === 'text' ? d.t : d.k === 'voice' ? t('Voice note') : d.k === 'photo' ? t('Photo') : d.k === 'poll' ? d.q : '';
  if (txt) toast(`${firstName(m.u)}: ${txt.slice(0, 80)}`, 4200);
});
// a notification tapped while the app is open
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.go) go(e.data.go); });
if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') window.__S = S;
start();
