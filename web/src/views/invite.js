// Family members: invite with a link or QR, say yes to people who ask, roles, removing someone.
import { S, emit, toast, memberById, colorOf, firstName, isManager, activeMembers, inviteLink, approveMember, shareAccess, removeMember, loadInfo } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, go, sheetFrame, backBar, memberAv, chips, empty } from '../ui.js';
import { t } from '../i18n.js';
import { esc, ago } from '../util.js';
import { api } from '../api.js';
import { qrSvg } from '../art/draw.js';
import { safetyNumber } from '../crypto.js';

const ROLE = () => ({ owner: t('Owner'), adult: t('Adult'), child: t('Child'), elder: t('Elder') });
const ROLE_HELP = () => ({ adult: t('Adults can add family, rooms and approve people.'), child: t('Children can look things up and add things.'), elder: t('Elders get bigger text and the same simple screens.') });
views.invite = () => {
  const ms = S.members, active = ms.filter((m) => m.status === 'active'), pend = ms.filter((m) => m.pending), mgr = isManager(), inv = S.ui.invite, lim = S.info?.limits;
  const full = lim && active.length >= lim.people;
  return {
    variant: 'fam', nav: null, title: t('People'),
    html: backBar('', '', 'family') + `<div class="px" style="margin-top:12px"><div class="h1 s">${esc(t('People in this home'))}</div><div class="sub">${esc(t('{n} of {m} people', { n: active.length, m: lim?.people ?? '' }))}</div></div>
      ${pend.length && mgr ? `<div class="sec"><div class="t1">${esc(t('Asking to join'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:10px">${pend.map((m) => `<div class="gl gs card s"><div class="row" style="gap:12px">${memberAv(m, 44)}<div style="flex:1;min-width:0"><div class="t2">${esc(m.name)}</div><div class="cp">${esc(t('Wants to join as {r}', { r: ROLE()[m.role].toLowerCase() }))}</div></div></div><div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="approve" data-id="${m.id}" type="button">${esc(t('Say yes'))}</button><button class="btn s g" data-a="askRemove" data-id="${m.id}" type="button">${esc(t('Not them'))}</button></div></div>`).join('')}</div>` : ''}
      <div class="sec"><div class="t1">${esc(t('Members'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:10px">${active.map((m) => `<button class="thing gl" data-a="member" data-id="${m.id}" type="button">${memberAv(m, 44)}<span class="tt"><div class="t2">${esc(m.id === S.me.id ? t('{n} (you)', { n: m.name }) : m.name)}</div><div class="cp">${esc(ROLE()[m.role])}${m.needs_key ? ' · ' + esc(t('On a new phone')) : ''}</div></span>${S.online.has(m.id) ? '<i class="dotg"></i>' : ''}${icon('chev', 18, 2)}</button>`).join('')}</div>
      ${mgr ? `<div class="sec"><div class="t1">${esc(t('Add someone'))}</div></div><div class="px"><div class="gl card"><div class="lbl">${esc(t('They will be'))}</div><div style="margin-top:8px">${chips('inv_role', [['adult', t('Adult')], ['child', t('Child')], ['elder', t('Elder')]], 'adult')}</div><div class="cp" style="margin-top:8px">${esc(ROLE_HELP()[F('inv_role', 'adult')])}</div>
        ${inv ? `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;margin-top:16px"><div class="qrbox">${qrSvg(inv.url, 176)}</div><div class="cp" style="text-align:center">${esc(t('Link works once and for 24 hours. You will be asked to say yes when they join.'))}</div><div class="row" style="gap:8px;width:100%"><button class="btn s ac" data-a="shareInvite" type="button" style="flex:1">${icon('share', 16, 2)}${esc(t('Send link'))}</button><button class="btn s g" data-a="copyInvite" type="button" style="flex:1">${icon('copy', 16, 2)}${esc(t('Copy'))}</button></div></div>`
        : `<div style="margin-top:16px">${full ? `<div class="cp" style="margin-bottom:10px">${esc(t('Your Free plan has room for {m} people.', { m: lim.people }))}</div>${btn(t('See Plus'), 'goto', { cls: 'w ac', d: { to: 'plans' } })}` : btn(t('Make an invite'), 'makeInvite', { cls: 'w' })}</div>`}</div></div>` : ''}`,
  };
};
const ROLE_OPTS = () => [['adult', t('Adult')], ['child', t('Child')], ['elder', t('Elder')]];
sheets.member = (sh) => {
  const m = memberById(sh.id); if (!m) return '';
  const self = m.id === S.me.id, owner = S.info?.home.owner_id === m.id, mgr = isManager();
  return sheetFrame(`<div class="row" style="gap:14px">${memberAv(m, 56)}<div style="flex:1;min-width:0"><div class="t1">${esc(m.name)}</div><div class="cp">${esc(ROLE()[m.role])}${owner ? '' : ''}</div></div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    ${m.needs_key && mgr && !self ? `<div class="gl card s" style="margin-top:14px;background:var(--mg-t)"><div class="t2">${esc(t('{n} is on a new phone', { n: firstName(m.id) }))}</div><div class="cp" style="margin:4px 0 10px">${esc(t('Share access so their things open on the new phone.'))}</div><button class="btn s" data-a="shareAccess" data-id="${m.id}" type="button">${esc(t('Share access'))}</button></div>` : ''}
    ${mgr && !self && !owner ? `<div class="fld"><span class="lbl">${esc(t('Role'))}</span><div style="margin-top:8px"><div class="stripe">${ROLE_OPTS().map(([v, l]) => `<button type="button" class="chip ${m.role === v ? 'on' : ''}" data-a="setRole" data-id="${m.id}" data-v="${v}">${esc(l)}</button>`).join('')}</div></div></div>` : ''}
    ${!self && m.pub && S.kr ? `<div class="fld"><span class="lbl">${esc(t('Safety number'))}</span><div class="mono bd" id="safety" style="margin-top:6px;font-weight:600">…</div><div class="cp" style="margin-top:4px">${esc(t('If {n} reads the same numbers on their phone, nobody is listening in between.', { n: firstName(m.id) }))}</div></div>` : ''}
    <div style="margin-top:18px;display:flex;flex-direction:column;gap:10px">${self ? '' : mgr && !owner ? `<button class="btn g" data-a="askRemove" data-id="${m.id}" type="button">${icon('out', 17, 2)}${esc(t('Remove from home'))}</button>` : ''}${self && !owner ? `<button class="btn g" data-a="askRemove" data-id="${m.id}" type="button">${icon('out', 17, 2)}${esc(t('Leave this home'))}</button>` : ''}</div>`);
};
Object.assign(A, {
  member: async (d) => {
    openSheet('member', { id: d.id }); const m = memberById(d.id);
    if (m?.pub && S.kr && d.id !== S.me.id) { const n = await safetyNumber(S.kr.pub, m.pub); const el = document.getElementById('safety'); if (el) el.textContent = n; }
  },
  makeInvite: async () => { S.ui.invite = await inviteLink(F('inv_role', 'adult')); emit(); },
  shareInvite: async () => { const u = S.ui.invite.url, text = t('Join our home on Kahan Hai: {u}', { u }); try { if (navigator.share) await navigator.share({ text, url: u }); else { await navigator.clipboard.writeText(u); toast(t('Link copied')); } } catch {} },
  copyInvite: async () => { try { await navigator.clipboard.writeText(S.ui.invite.url); toast(t('Link copied')); } catch { toast(t('Could not copy. Press and hold the link.')); } },
  setRole: async (d) => { await api('PUT', `/api/homes/${S.hid}/members/${d.id}/role`, { role: d.v }); await loadInfo(); toast(t('Saved')); },
  askRemove: (d) => { const m = memberById(d.id), self = d.id === S.me.id; openSheet('confirm', { title: self ? t('Leave this home?') : m.pending ? t('Not them?') : t('Remove {n}?', { n: m?.name }), sub: self ? t('You will not see this home any more.') : t('Their access ends now. We also change the home key so they cannot read anything new.'), act: 'doRemove', id: d.id, label: self ? t('Leave') : t('Remove') }); },
  doRemove: async (d) => { closeSheet(); const self = d.id === S.me.id; await removeMember(memberById(d.id)); if (self) { const { refreshMe } = await import('../state.js'); await refreshMe(); go('home', true); } toast(t('Done')); },
});
