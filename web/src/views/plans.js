// Plans: what you can enter, shown as dials. Going back to Free never deletes anything.
import { S, emit, toast, refreshMe, loadInfo } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, go, sheetFrame, backBar, seg } from '../ui.js';
import { t } from '../i18n.js';
import { esc, shortDate } from '../util.js';
import { api } from '../api.js';
import * as IAP from '../iap.js';
import { dial } from '../art/draw.js';

const inr = (n) => '₹' + n;
views.plans = () => {
  if (IAP.ready() && !S.ui.iapAsked) { S.ui.iapAsked = true; IAP.prices().then((p) => { if (p) { S.ui.iapPrice = p; emit(); } }); }
  const i = S.info, u = i?.usage || {}, l = i?.limits || {}, plan = i?.home.plan || 'free', until = i?.home.plan_until, owner = i?.home.owner_id === S.me.id;
  const pr = S.cfg?.prices || { month: 99, year: 799, home: 49 }, per = F('per', 'year');
  const d = (k, label, mx) => `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;flex:1;min-width:0">${dial(u[k] || 0, mx, 92, label)}</div>`;
  const plus = plan === 'plus';
  const feats = [t('Up to 10 people'), t('Unlimited rooms, things and memories'), t('Your own rooms, like Gym or Dadaji’s room'), t('30 days of where the family has been'), t('Unlimited saved places with arrive and leave alerts'), t('5,000 photos and voice notes')];
  return {
    variant: 'day', nav: null, title: t('Plans'),
    html: backBar('', '', 'home') + `<div class="px" style="margin-top:12px"><div class="h1 s">${esc(t('Your plan'))}</div><div class="sub">${esc(plus ? t('Plus until {d}.', { d: shortDate(until) }) : t('Free. Plus is there when your home grows.'))}</div></div>
      <div class="gl card" style="margin:16px 22px 0"><div class="lbl" style="margin-bottom:12px">${esc(t('What you have added'))}</div><div class="row" style="gap:6px;align-items:flex-start">${d('people', t('people'), l.people)}${d('rooms', t('rooms'), l.rooms)}${d('things', t('things'), l.things)}${d('memories', t('memories'), l.memories)}</div>
        <div class="cp" style="margin-top:14px;display:flex;gap:8px;align-items:flex-start"><span style="flex:none;margin-top:1px">${icon('shield', 16, 2)}</span><span>${esc(t('Going back to Free never deletes anything. It only stops new additions past the limit.'))}</span></div></div>
      ${plus ? `<div class="gl gs card" style="margin:14px 22px 0"><div class="row2"><div class="t1">Plus</div>${pill(t('Active'), 'ac')}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('Thank you. Everyone in {h} has Plus.', { h: '' }).replace(/\s+\./, '.'))}</div>${owner ? `<div style="margin-top:12px">${btn(t('Add another year or month'), 'buy', { cls: 's g', d: { what: 'plus' } })}</div>` : ''}</div>`
      : `<div class="gl gs card" style="margin:14px 22px 0;box-shadow:0 10px 34px rgba(90,70,160,.12),inset 0 0 0 1.5px rgba(106,85,232,.35)"><div class="row2"><div class="t1">Plus</div>${pill(t('Best for a big family'), 'mg')}</div>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">${feats.map((x) => `<div class="row" style="gap:10px;align-items:flex-start"><span class="chk">${icon('check', 14, 2.6)}</span><span class="bd">${esc(x)}</span></div>`).join('')}</div>
        <div style="margin-top:16px">${seg('per', [['month', t('Monthly')], ['year', t('Yearly, 2 months free')]], 'year')}</div>
        <div style="margin-top:14px;display:flex;align-items:baseline;gap:6px"><span class="h1 s">${esc(IAP.ready() && S.ui.iapPrice?.[per] ? S.ui.iapPrice[per] : inr(per === 'year' ? pr.year : pr.month))}</span><span class="cp">${esc(per === 'year' ? t('a year') : t('a month'))}</span></div>
        ${owner ? `<div style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${i?.home.trial_used ? '' : btn(t('Try Plus free for 14 days'), 'trial', { cls: 'w ac' })}${btn(t('Get Plus'), 'buy', { cls: `w ${i?.home.trial_used ? 'ac' : 'g'}`, d: { what: 'plus' } })}</div>` : `<div class="cp" style="margin-top:12px">${esc(t('Only the owner of the home can change the plan.'))}</div>`}</div>`}
      ${IAP.inApp() ? '' : `<div class="gl card s" style="margin:14px 22px 0"><div class="row2"><div><div class="t2">${esc(t('A second home'))}</div><div class="cp">${esc(t('For parents’ place or a hometown house. {p} a month.', { p: inr(pr.home) }))}</div></div>${btn(t('Add'), 'buy', { cls: 's g', d: { what: 'home' } })}</div></div>`}
      ${IAP.ready() ? `<div class="px" style="margin-top:14px;text-align:center">${btn(t('Restore purchases'), 'restore', { cls: 's g' })}<div class="cp" style="margin-top:10px">${esc(t('Plus renews automatically until you cancel it in your App Store or Google Play account. The price above is charged to that account.'))}</div><div class="cp" style="margin-top:8px"><a href="${(window.KAHAN_API || '') + '/terms'}" target="_blank" rel="noopener">${esc(t('Terms of use'))}</a> · <a href="${(window.KAHAN_API || '') + '/privacy'}" target="_blank" rel="noopener">${esc(t('Privacy policy'))}</a></div></div>` : ''}
      <div class="px cp" style="margin-top:16px;text-align:center">${esc(IAP.inApp() ? '' : S.cfg?.billing === 'test' ? t('Test mode: Plus turns on instantly and no money is taken.') : t('Payments are handled by Razorpay. We never see your card.'))}</div>`,
  };
};
Object.assign(A, {
  restore: async () => { const r = await IAP.restore(); toast(r === 'plus' ? t('Plus is back on.') : t('Nothing to restore.')); },
  trial: async () => { await api('POST', `/api/homes/${S.hid}/trial`, {}); await loadInfo(); await refreshMe(); toast(t('Plus is on for 14 days. Enjoy.')); },
  buy: async (d) => {
    // inside the phone apps the store's own checkout is the only allowed way to pay for a subscription
    if (IAP.inApp()) {
      if (d.what === 'home') return; // the store build has no second-home product yet, and the app must not point people to a web checkout
      const r = await IAP.buy(F('per', 'year'));
      toast(r === 'plus' ? t('Plus is on. Thank you.') : r === 'pending' ? t('Thank you. Plus will switch on in a minute.') : t('No purchase was made.')); return;
    }
    const r = await api('POST', `/api/homes/${S.hid}/checkout`, { what: d.what, period: F('per', 'year') });
    if (r.url) { location.href = r.url; return; }
    await loadInfo(); await refreshMe(); toast(d.what === 'home' ? t('A second home is ready. Make it from the home menu.') : t('Plus is on. Thank you.'));
  },
});
