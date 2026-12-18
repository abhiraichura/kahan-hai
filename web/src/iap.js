// Buying Plus inside the iPhone and Android apps. Apple and Google require their own checkout for subscriptions in an app,
// so the apps use RevenueCat (which talks to both stores). The purchase is made FOR THE HOME: RevenueCat's user id is the home id,
// and the server switches Plus on only when RevenueCat confirms the purchase (see revenuecatWebhook in src/billing.js).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { S, loadInfo, refreshMe } from './state.js';
import { t } from './i18n.js';

const key = () => { try { return Capacitor.getPlatform() === 'ios' ? window.KAHAN_RC_IOS : window.KAHAN_RC_ANDROID; } catch { return ''; } };
export const inApp = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };
export const ready = () => inApp() && !!key();
let P = null, configuredFor = null, offering = null;
const plugin = () => (P ||= registerPlugin('Purchases'));

async function setup() {
  const hid = S.hid; if (!hid) throw new Error(t('Open your home first.'));
  if (configuredFor !== hid) {
    if (configuredFor == null) await plugin().configure({ apiKey: key(), appUserID: hid });
    else await plugin().logIn({ appUserID: hid });
    configuredFor = hid; offering = null;
  }
}
const pick = (o, period) => (o?.availablePackages || []).find((p) => p.packageType === (period === 'year' ? 'ANNUAL' : 'MONTHLY') || p.identifier === (period === 'year' ? '$rc_annual' : '$rc_monthly'));

// the price exactly as the store shows it (Apple wants the store's own price on screen, not ours)
export async function prices() {
  if (!ready()) return null;
  try { await setup(); offering ||= (await plugin().getOfferings()).current; return { month: pick(offering, 'month')?.product?.priceString || null, year: pick(offering, 'year')?.product?.priceString || null }; } catch { return null; }
}
async function settle() {
  // the store confirms to RevenueCat, RevenueCat confirms to our server: usually a few seconds
  for (let i = 0; i < 12; i++) { await loadInfo(); if (S.info?.home.plan === 'plus') break; await new Promise((r) => setTimeout(r, 1500)); }
  await refreshMe();
  return S.info?.home.plan === 'plus';
}
export async function buy(period) {
  if (!ready()) throw new Error(t('Subscriptions are not switched on in this app yet.'));
  await setup(); offering ||= (await plugin().getOfferings()).current;
  const pkg = pick(offering, period); if (!pkg) throw new Error(t('This plan is not available right now. Please try again later.'));
  try { await plugin().purchasePackage({ aPackage: pkg }); }
  catch (e) { if (e?.userCancelled || /cancel/i.test(e?.message || '')) return 'cancelled'; throw new Error(t('The purchase did not go through. You have not been charged.')); }
  return (await settle()) ? 'plus' : 'pending';
}
// Apple requires a "Restore purchases" button
export async function restore() {
  if (!ready()) throw new Error(t('Subscriptions are not switched on in this app yet.'));
  await setup(); await plugin().restorePurchases();
  return (await settle()) ? 'plus' : 'none';
}
