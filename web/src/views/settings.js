// Settings: who you are, language, text size, notifications, location, privacy, your data, leaving.
import { S, emit, toast, setPref, setMyProfile, renameHome, signOut, refreshMe, isManager, memberById, homeName, colorOf } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, go, sheetFrame, backBar, field, input, seg } from '../ui.js';
import { t } from '../i18n.js';
import { esc, dayKey } from '../util.js';
import { api } from '../api.js';
import * as D from '../data.js';
import * as L from '../loc.js';
import * as B from '../brain.js';
import { pushState, enablePush, disablePush, testPush, syncPrefs } from '../push.js';
import { saveFile } from '../media.js';

let push = 'off', lastPushCheck = 0;
const ptoggle = (k, on) => `<button type="button" class="tgl ${on ? '' : 'off'}" role="switch" aria-checked="${!!on}" data-a="pref" data-k="${k}"></button>`;
const rowT = (ico, title, sub, right) => `<div class="row2" style="padding:12px 0;gap:14px"><div class="row" style="gap:12px;min-width:0;align-items:flex-start"><span class="ib" style="width:38px;height:38px;border-radius:12px">${icon(ico, 18, 1.9)}</span><div style="min-width:0"><div class="t2">${esc(title)}</div>${sub ? `<div class="cp" style="margin-top:2px">${esc(sub)}</div>` : ''}</div></div>${right}</div>`;
const card = (title, inner) => `<div class="sec"><div class="t2">${esc(title)}</div></div><div class="gl card" style="margin:0 22px;padding:4px 16px">${inner}</div>`;
views.settings = () => {
  if (Date.now() - lastPushCheck > 4000) { lastPushCheck = Date.now(); pushState().then((s) => { if (s !== push) { push = s; emit(); } }); }
  const me = S.me, pl = L.places(), home = pl.find((x) => x.d.kind === 'home'), work = pl.find((x) => x.d.kind === 'work'), owner = S.info?.home.owner_id === me.id, plan = S.info?.home.plan === 'plus';
  const hr = '<div class="hr" style="margin:0"></div>';
  const pushText = { on: t('On for this phone'), off: t('Off — tap to enable'), blocked: t('Blocked in phone settings'), ios_tab: t('Add to Home Screen in Safari first'), unsupported: t('Not available in this browser') }[push];
  return {
    variant: 'fam', nav: null, title: t('Settings'),
    html: backBar('', '', 'home') + `<div class="tr" style="padding-top:6px;align-items:center"><div><div class="h1 s" style="font-size:28px;line-height:1.1">${esc(t('Settings'))}</div><div class="cp" style="margin-top:3px">${esc(homeName())} · ${esc(plan ? t('Plus plan') : t('Free plan'))}</div></div><span class="kh-soft-av-circle" style="background:${colorOf(memberById(me.id)).bg};color:${colorOf(memberById(me.id)).fg};width:44px;height:44px;font-size:17px">${esc((me.name || '?')[0].toUpperCase())}</span></div>
    <div class="kh-hero kh-hero-lav" style="margin-top:14px"><div class="lbl">${esc(t('Your profile'))}</div><div class="row" style="gap:8px;margin-top:8px"><div style="flex:1">${input('s_name', { def: me.name || '', enter: 'saveName' })}</div>${btn(t('Save'), 'saveName', { cls: 's ac' })}</div></div>
    ${card(t('This home'), `${isManager() ? `<div class="fld" style="margin:10px 0 6px"><span class="lbl">${esc(t('Home name'))}</span><div class="row" style="gap:8px;margin-top:6px"><div style="flex:1">${input('s_home', { def: homeName(), enter: 'saveHome' })}</div>${btn(t('Save'), 'saveHome', { cls: 's g' })}</div></div>${hr}` : ''}${rowT('card', t('Plan'), plan ? t('Plus') : t('Free'), `<button class="btn s g" data-a="goto" data-to="plans" type="button">${esc(t('See plans'))}</button>`)}${hr}${rowT('people', t('People'), t('{n} in this home', { n: S.members.filter((m) => m.status === 'active').length }), `<button class="btn s g" data-a="goto" data-to="invite" type="button">${esc(t('Manage'))}</button>`)}${isManager() ? hr + rowT('home', t('Rooms'), '', `<button class="btn s g" data-a="openRooms" type="button">${esc(t('Manage'))}</button>`) : ''}`)}
    ${card(t('Looks and language'), `<div style="padding:12px 0">${seg('lang', [['en', 'English'], ['hi', 'हिन्दी']], S.prefs.lang).replace(/data-a="pick" data-k="lang"/g, 'data-a="setLang" data-k="lang"')}</div>${hr}${rowT('eye', t('Bigger text and buttons'), t('Easier to read and tap'), ptoggle('elder', S.prefs.elder))}`)}
    ${card(t('Reminders'), `${rowT('bell', t('Reminders when the app is closed'), pushText, push === 'on' ? ptoggle('push', true) : push === 'off' ? ptoggle('push', false) : '')}${push === 'on' ? hr + rowT('send', t('Test notification'), t('Verify push works on this phone'), `<button class="btn s g" data-a="sendTestPush" type="button">${esc(t('Send test'))}</button>`) : ''}${hr}<div style="padding:11px 0"><div class="t2">${esc(t('Interactive “What happened?” nudge after'))}</div><div class="cp" style="margin-top:2px">${esc(t('If a task stays unanswered, Loci nudges with options to delay, pass to family, or drop it.'))}</div><div class="stripe" style="margin-top:8px">${[10, 15, 30, 60].map((m) => `<button type="button" class="chip ${(Number(S.prefs.nudgeMin) || 15) === m ? 'on' : ''}" data-a="setNudgeMin" data-m="${m}">${m === 60 ? '1 hr' : `${m} min`}</button>`).join('')}</div></div>${hr}${rowT('moon', t('Evening summary at 9 pm'), t('What moved and what got done today'), ptoggle('wrap', S.prefs.wrap))}`)}
    ${card(t('Location'), `${rowT('pin', t('Share my location with family'), S.prefs.share ? t('On while the app is open') : t('Off'), `<button type="button" class="tgl ${S.prefs.share ? '' : 'off'}" role="switch" aria-checked="${!!S.prefs.share}" data-a="flipShare"></button>`)}${hr}${rowT('home', t('Home'), home ? t('Saved (200m zone)') : t('Not saved yet'), `<button class="btn s g" data-a="setHere" data-kind="home" type="button">${esc(home ? t('Update') : t('Set from here'))}</button>`)}${hr}${rowT('bag', t('Auto-start Heading Out (200m)'), home ? t('Automatically shows your going-out list when you leave 200m from Home') : t('Save Home above first'), ptoggle('autoOuting', S.prefs.autoOuting !== false))}${hr}${rowT('mark', t('Nudge me near places I saved'), t('A quiet note like “Order the fries” when you arrive'), ptoggle('nudges', S.prefs.nudges !== false))}`)}
    ${card(t('Voice'), rowT('mic', t('Voice search'), S.prefs.voice ? t('On. Your phone’s speech service turns your voice into words.') : t('Off. You can always type.'), ptoggle('voice', S.prefs.voice)))}
    ${(() => {
      const caps = B.aiCapabilities();
      const tierDesc = caps.tier === 'cloud_scan'
        ? t('Local Home Brain + explicit opt-in receipt parsing with automatic PII stripping (Zero Data Retention).')
        : caps.tier === 'ondevice'
          ? (caps.onDeviceReady ? t('On-device WebGPU / Native AI ready — zero data leaves your phone.') : t('This browser has no local GPU LLM; safely running 100% Local Home Brain.'))
          : t('100% deterministic local algorithms on your phone. Zero AI downloads, zero cloud calls.');
      return card(t('Intelligence & AI Privacy'), `
        <div style="padding:12px 0">
          ${seg('aiTier', [['local', t('Local only')], ['ondevice', t('On-device AI')], ['cloud_scan', t('+ Photo scan')]], caps.tier).replace(/data-a="pick" data-k="aiTier"/g, 'data-a="setAiTier" data-k="aiTier"')}
          <div class="cp" style="margin-top:8px;line-height:1.4">${esc(tierDesc)}</div>
        </div>
        ${hr}
        ${rowT('cam', t('On-device Photo & Bill Scanner'), t('Scans receipts, bills & medicine strips locally in RAM — photos are never uploaded or saved.'), pill(t('100% local'), 'ok'))}
        ${hr}
        ${rowT('lock', t('Document Vault isolation'), t('Aadhaar, PAN & Vault records are strictly blocked from all AI & Home Brain features.'), pill(t('Always locked'), 'ok'))}
      `);
    })()}
    ${card(t('Your privacy'), `<div style="padding:12px 0"><div class="bd" style="color:var(--ink2)">${esc(t('Everything you add is sealed on your phone before it is sent. We keep only scrambled data and cannot read your things, chat, memories or locations. Your phone number is stored as a one-way code.'))}</div></div>${hr}${rowT('upl', t('Download my data'), t('A readable copy of everything you can see'), `<button class="btn s g" data-a="exportData" type="button">${esc(t('Download'))}</button>`)}`)}
    ${card(t('Account'), `${rowT('out', t('Sign out'), t('Your recovery code opens your things again on any phone.'), `<button class="btn s g" data-a="askSignOut" type="button">${esc(t('Sign out'))}</button>`)}${hr}${owner ? rowT('trash', t('Delete this home'), t('Removes it for everyone, for good'), `<button class="btn s warn" data-a="askDelHome" type="button">${esc(t('Delete'))}</button>`) + hr : ''}${rowT('trash', t('Delete my account'), t('Removes you and everything you own'), `<button class="btn s warn" data-a="askDelMe" type="button">${esc(t('Delete'))}</button>`)}`)}
    <div class="px cp" style="text-align:center;margin-top:20px">Loci · ${esc(t('Made for families'))}</div>`,
  };
};
Object.assign(A, {
  saveName: async () => { const n = F('s_name', S.me.name || '').trim(); if (!n) return; await setMyProfile(n); toast(t('Saved')); },
  saveHome: async () => { const n = F('s_home', '').trim(); if (!n) return; await renameHome(n); toast(t('Saved')); },
  setLang: (d) => { setPref('lang', d.v); },
  setAiTier: (d) => { setPref('aiTier', d.v); toast(t('Privacy tier updated')); },
  setNudgeMin: (d) => { setPref('nudgeMin', parseInt(d.m || '15', 10) || 15); toast(t('Follow-up nudge timing saved')); },
  pref: async (d) => {
    const k = d.k;
    if (k === 'push') { try { if (push === 'on') { await disablePush(); push = 'off'; } else { await enablePush(); push = 'on'; toast(t('Reminders will reach this phone even when the app is closed.')); } } catch (e) { toast(e.message); } emit(); return; }
    if (k === 'nudges') { setPref('nudges', S.prefs.nudges === false); return; }
    if (k === 'autoOuting') { setPref('autoOuting', S.prefs.autoOuting === false); L.start(); return; }
    setPref(k, !S.prefs[k]); if (k === 'wrap') syncPrefs();
    if (k === 'voice' && S.prefs.voice) toast(t('Voice search is on.'));
  },
  sendTestPush: async () => {
    const r = await testPush();
    if (r.sent > 0) toast(t('Test notification sent!'));
    else toast(t('Could not deliver ({s}). Toggle notifications off and on again.', { s: r.results?.[0]?.status || 'no device' }));
  },
  exportData: () => {
    // Export all household data EXCEPT PIN-locked Document Vault entries (strictly isolated!)
    const careExport = [...S.rec.values()]
      .filter((r) => r.kind === 'care' && r.d?.mod !== 'vault_entry' && r.d?.mod !== 'vault_lock' && r.d?.mod !== 'cg_pass')
      .map((r) => ({ id: r.id, mod: r.d?.mod, ...r.d }));
    const out = { exported: new Date().toISOString(), app: 'Loci', home: homeName(), people: S.members.filter((m) => m.status === 'active').map((m) => m.name), rooms: D.rooms().map((r) => r.d), things: D.things().map((x) => ({ ...x.d, where: D.whereIs(x) })), memories: D.memories().map((x) => x.d), reminders: D.reminders().map((x) => ({ ...x.d, due: x.due, to: x.to })), care: careExport };
    saveFile(`loci-${dayKey()}.json`, JSON.stringify(out, null, 2)); toast(t('Downloaded'));
  },
  askSignOut: () => openSheet('confirm', { title: t('Sign out?'), sub: t('To open your things again you will need your phone number and your recovery code.'), act: 'doSignOut', label: t('Sign out') }),
  doSignOut: async () => { closeSheet(); await signOut(false); go('home', true); },
  askDelHome: () => openSheet('confirm', { title: t('Delete this home?'), sub: t('All rooms, things, memories and chat are removed for everyone. This cannot be undone.'), act: 'doDelHome', label: t('Delete the home') }),
  doDelHome: async () => { closeSheet(); await api('DELETE', `/api/homes/${S.hid}`); S.hid = null; await refreshMe(); go('home', true); toast(t('Home deleted')); },
  askDelMe: () => openSheet('confirm', { title: t('Delete your account?'), sub: t('Your account and everything you own are removed. This cannot be undone.'), act: 'doDelMe', label: t('Delete my account') }),
  doDelMe: async () => { closeSheet(); await api('DELETE', '/api/me'); await signOut(false); toast(t('Your account is deleted')); },
});
