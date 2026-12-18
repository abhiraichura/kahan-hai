// Settings: Profile & Photo, Family Home Photo, Turn On What You Need, 11pm Plan Reminder, Privacy & Account.
import { S, emit, toast, setPref, setMyProfile, setMyAvatar, removeMyAvatar, renameHome, signOut, refreshMe, isManager, memberById, homeName, blobUrl } from '../state.js';
import { A, views, F, btn, pill, icon, openSheet, closeSheet, go, backBar, input, seg } from '../ui.js';
import { t } from '../i18n.js';
import { esc, dayKey } from '../util.js';
import { api } from '../api.js';
import { svgIcon } from '../art/loci_icons.js';
import * as D from '../data.js';
import * as C from '../care.js';
import * as L from '../loc.js';
import * as B from '../brain.js';
import * as LF from '../life.js';
import { pushState, enablePush, disablePush, testPush, syncPrefs } from '../push.js';
import { saveFile, pickFile, shrinkImage } from '../media.js';

let push = 'off', lastPushCheck = 0;

const ptoggle = (k, on) => `<button type="button" class="tgl ${on ? '' : 'off'}" role="switch" aria-checked="${!!on}" data-a="pref" data-k="${k}"></button>`;
const rowT = (icName, title, sub, right) => `<div class="row2" style="padding:12px 0;gap:14px"><div class="row" style="gap:12px;min-width:0;align-items:flex-start"><span class="ib" style="width:38px;height:38px;border-radius:12px;flex-shrink:0">${svgIcon(icName, 18, 2)}</span><div style="min-width:0"><div class="t2">${esc(title)}</div>${sub ? `<div class="cp" style="margin-top:2px">${esc(sub)}</div>` : ''}</div></div>${right}</div>`;
const card = (title, inner, rightHtml = '') => `<div class="sec"><div class="t2">${esc(title)}</div>${rightHtml}</div><div class="gl card" style="margin:0 20px;padding:4px 16px">${inner}</div>`;

views.settings = () => {
  if (Date.now() - lastPushCheck > 4000) { lastPushCheck = Date.now(); pushState().then((s) => { if (s !== push) { push = s; emit(); } }); }
  const me = S.me, meMem = memberById(me.id), pl = L.places(), home = pl.find((x) => x.d.kind === 'home');
  const owner = S.info?.home.owner_id === me.id, plan = S.info?.home.plan === 'plus';
  const hr = '<div class="hr" style="margin:0"></div>';
  const pushText = { on: t('On for this phone'), off: t('Off — tap to enable'), blocked: t('Blocked in phone settings'), ios_tab: t('Add to Home Screen in Safari first'), unsupported: t('Not available in this browser') }[push];
  const hasAv = !!meMem?.avatar;
  const homePic = C.homePhotoDoc();
  const enabledCnt = LF.APP_MODULES.filter(([k]) => LF.isModOn(k)).length;

  const avatarEl = hasAv
    ? `<img data-blob="${esc(meMem.avatar)}" data-aud="home" alt="" style="width:56px;height:56px;border-radius:50%;object-fit:cover;border:2px solid #FFFFFF;box-shadow:0 6px 16px rgba(17,17,17,.12)">`
    : `<span class="kh-soft-av-circle" style="width:56px;height:56px;font-size:21px">${esc((me.name || '?')[0].toUpperCase())}</span>`;

  const modulesCard = card(
    t('Turn on what you need'),
    `<div style="padding:12px 0">
      <div class="cp" style="line-height:1.4">${esc(t('Select which features appear for your whole family. Turned-off items stay hidden everywhere until re-enabled.'))}</div>
      <div style="display:flex;flex-wrap:wrap;gap:7px;margin-top:11px">
        ${LF.APP_MODULES.map(([k, lbl]) => {
          const on = LF.isModOn(k);
          return `<button type="button" class="chip ${on ? 'on' : ''}" data-a="setModTog" data-k="${k}" style="height:33px;padding:0 11px;font-size:12.5px;display:inline-flex;align-items:center;gap:6px;${on ? '' : 'opacity:.6'}">${svgIcon(k, 14, 2.1)}<span>${esc(t(lbl))}</span></button>`;
        }).join('')}
      </div>
      <div class="row" style="gap:7px;margin-top:12px">
        <button class="btn s g" data-a="setModPreset" data-v="essentials" type="button" style="height:31px;padding:0 12px;font-size:12px">${esc(t('Essentials only'))}</button>
        <button class="btn s g" data-a="setModPreset" data-v="all" type="button" style="height:31px;padding:0 12px;font-size:12px">${esc(t('Enable all'))}</button>
        <span class="cp" style="margin-left:auto;font-size:11.5px;font-weight:700">${enabledCnt}/${LF.APP_MODULES.length} ${esc(t('on'))}</span>
      </div>
    </div>`,
    pill(t('Family-wide'), 'ac')
  );

  const familyPhotoRow = `<div style="padding:12px 0">
    <div class="row2" style="gap:12px">
      <div class="row" style="gap:12px;min-width:0">
        <span class="ib" style="width:38px;height:38px;border-radius:12px;flex-shrink:0">${svgIcon('image', 18, 2)}</span>
        <div style="min-width:0">
          <div class="t2">${esc(t('Family home photo'))}</div>
          <div class="cp" style="margin-top:2px">${esc(t('Displayed at the top of Home with the search bar overlaid at the bottom'))}</div>
        </div>
      </div>
      <button class="btn s ac" data-a="uploadHomePhoto" type="button" style="height:33px;padding:0 12px;font-size:12px">${esc(homePic?.blob ? t('Change') : t('Upload'))}</button>
    </div>
    ${homePic?.blob ? `<div style="margin-top:10px;position:relative"><img data-blob="${esc(homePic.blob)}" data-aud="home" alt="" style="width:100%;height:112px;object-fit:cover;border-radius:16px"><button class="btn s warn" data-a="removeHomePhoto" type="button" style="position:absolute;right:8px;bottom:8px;height:28px;padding:0 10px;font-size:11.5px">${esc(t('Remove'))}</button></div>` : ''}
  </div>`;

  return {
    variant: 'fam', nav: null, title: t('Settings'),
    html: backBar('', '', 'home')
      + `<div class="tr" style="padding-top:6px;align-items:center"><div><div class="h1 s">${esc(t('Settings'))}</div><div class="cp" style="margin-top:3px">${esc(homeName())} · ${esc(plan ? t('Plus plan') : t('Free plan'))}</div></div></div>`
      + `<div class="kh-hero" style="margin-top:12px">
          <div class="lbl">${esc(t('Your profile'))}</div>
          <div class="row" style="gap:13px;margin-top:10px;align-items:center">
            <button type="button" data-a="uploadAvatar" aria-label="${esc(t('Change profile photo'))}" style="position:relative;background:none;border:0;padding:0;cursor:pointer;flex-shrink:0">
              ${avatarEl}
              <span style="position:absolute;right:-2px;bottom:-2px;width:22px;height:22px;border-radius:50%;background:#FF5A1F;color:#fff;display:inline-flex;align-items:center;justify-content:center;border:2px solid #fff">${svgIcon('cam', 11, 2.3)}</span>
            </button>
            <div style="flex:1;min-width:0">
              <div class="row" style="gap:8px"><div style="flex:1">${input('s_name', { def: me.name || '', enter: 'saveName', label: t('Your name') })}</div>${btn(t('Save'), 'saveName', { cls: 's ac' })}</div>
              <div class="row" style="gap:10px;margin-top:7px">
                <button class="link cp" data-a="uploadAvatar" type="button" style="font-size:12px;font-weight:700;color:#FF5A1F">${esc(hasAv ? t('Change photo') : t('Upload photo'))}</button>
                ${hasAv ? `<button class="link cp" data-a="removeAvatar" type="button" style="font-size:12px;font-weight:700;color:#111111">${esc(t('Remove'))}</button>` : ''}
              </div>
            </div>
          </div>
        </div>`
      + modulesCard
      + card(t('This home'), `${isManager() ? `<div class="fld" style="margin:10px 0 6px"><span class="lbl">${esc(t('Home name'))}</span><div class="row" style="gap:8px;margin-top:6px"><div style="flex:1">${input('s_home', { def: homeName(), enter: 'saveHome', label: t('Home name') })}</div>${btn(t('Save'), 'saveHome', { cls: 's g' })}</div></div>${hr}` : ''}${familyPhotoRow}${hr}${rowT('finances', t('Plan'), plan ? t('Plus') : t('Free'), `<button class="btn s g" data-a="goto" data-to="plans" type="button">${esc(t('See plans'))}</button>`)}${hr}${rowT('staff', t('People'), t('{n} in this home', { n: S.members.filter((m) => m.status === 'active').length }), `<button class="btn s g" data-a="goto" data-to="invite" type="button">${esc(t('Manage'))}</button>`)}${isManager() ? hr + rowT('home', t('Rooms'), '', `<button class="btn s g" data-a="openRooms" type="button">${esc(t('Manage'))}</button>`) : ''}`)
      + card(t('Looks and language'), `<div style="padding:12px 0">${seg('lang', [['en', 'English'], ['hi', 'हिन्दी']], S.prefs.lang).replace(/data-a="pick" data-k="lang"/g, 'data-a="setLang" data-k="lang"')}</div>${hr}${rowT('textsize', t('Bigger text and buttons'), t('Easier to read and tap'), ptoggle('elder', S.prefs.elder))}`)
      + card(t('Reminders'), `${rowT('misc', t('Reminders when the app is closed'), pushText, push === 'on' ? ptoggle('push', true) : push === 'off' ? ptoggle('push', false) : '')}${push === 'on' ? hr + rowT('nav', t('Test notification'), t('Verify push works on this phone'), `<button class="btn s g" data-a="sendTestPush" type="button">${esc(t('Send test'))}</button>`) : ''}${hr}${rowT('plan', t('11:00 PM Plan Tomorrow reminder'), t('Asks you each night at 11 PM to plan tomorrow’s tasks'), ptoggle('dailyPlan', S.prefs.dailyPlan !== false))}${hr}<div style="padding:11px 0"><div class="t2">${esc(t('Interactive “What happened?” nudge after'))}</div><div class="cp" style="margin-top:2px">${esc(t('If a task stays unanswered, Loci nudges with options to delay, pass to family, or drop it.'))}</div><div class="stripe" style="margin-top:8px">${[10, 15, 30, 60].map((m) => `<button type="button" class="chip ${(Number(S.prefs.nudgeMin) || 15) === m ? 'on' : ''}" data-a="setNudgeMin" data-m="${m}">${m === 60 ? '1 hr' : `${m} min`}</button>`).join('')}</div></div>${hr}${rowT('clock', t('Evening summary at 9 pm'), t('What moved and what got done today'), ptoggle('wrap', S.prefs.wrap))}`)
      + card(t('Location'), `${rowT('pin', t('Share my location with family'), S.prefs.share ? (L.nativeApp() ? t('On, even when the app is closed') : t('On while the app is open')) : t('Off'), `<button type="button" class="tgl ${S.prefs.share ? '' : 'off'}" role="switch" aria-checked="${!!S.prefs.share}" data-a="flipShare"></button>`)}${hr}${rowT('home', t('Home'), home ? t('Saved (200m zone)') : t('Not saved yet'), `<button class="btn s g" data-a="setHere" data-kind="home" type="button">${esc(home ? t('Update') : t('Set from here'))}</button>`)}${hr}${rowT('errands', t('Auto-start Heading Out (200m)'), home ? t('Automatically shows your going-out list when you leave 200m from Home') : t('Save Home above first'), ptoggle('autoOuting', S.prefs.autoOuting !== false))}${hr}${rowT('nav', t('Nudge me near places I saved'), t('A quiet note when you arrive near a saved place'), ptoggle('nudges', S.prefs.nudges !== false))}`)
      + card(t('Voice'), rowT('mic', t('Voice search'), S.prefs.voice ? t('On. Your phone’s speech service turns your voice into words.') : t('Off. You can always type.'), ptoggle('voice', S.prefs.voice)))
      + (() => {
        const caps = B.aiCapabilities();
        const tierDesc = caps.tier === 'cloud_scan'
          ? t('Local Home Brain + explicit opt-in receipt parsing with automatic PII stripping (Zero Data Retention).')
          : caps.tier === 'ondevice'
            ? (caps.onDeviceReady ? t('On-device WebGPU / Native AI ready — zero data leaves your phone.') : t('This browser has no local GPU LLM; safely running 100% Local Home Brain.'))
            : t('100% deterministic local algorithms on your phone. Zero AI downloads, zero cloud calls.');
        return card(t('Intelligence & Privacy'), `
          <div style="padding:12px 0">
            ${seg('aiTier', [['local', t('Local only')], ['ondevice', t('On-device AI')], ['cloud_scan', t('+ Photo scan')]], caps.tier).replace(/data-a="pick" data-k="aiTier"/g, 'data-a="setAiTier" data-k="aiTier"')}
            <div class="cp" style="margin-top:8px;line-height:1.4">${esc(tierDesc)}</div>
          </div>
          ${hr}
          ${rowT('cam', t('On-device Photo & Bill Scanner'), t('2-pass local OCR in RAM — photos are never uploaded or saved.'), pill(t('100% local'), 'ac'))}
          ${hr}
          ${rowT('vault', t('Document Vault isolation'), t('Aadhaar, PAN & Vault records are strictly blocked from all AI & Home Brain features.'), pill(t('Locked'), 'ac'))}
        `);
      })()
      + card(t('Your privacy'), `<div style="padding:12px 0"><div class="bd" style="color:var(--ink2)">${esc(t('Everything you add is sealed on your phone before it is sent. We keep only scrambled data and cannot read your things, chat, memories or locations.'))}</div></div>${hr}${rowT('download', t('Download my data'), t('A readable copy of everything you can see'), `<button class="btn s g" data-a="exportData" type="button">${esc(t('Download'))}</button>`)}`)
      + card(t('Account'), `${rowT('logout', t('Sign out'), t('Your recovery code opens your things again on any phone.'), `<button class="btn s g" data-a="askSignOut" type="button">${esc(t('Sign out'))}</button>`)}${hr}${owner ? rowT('trash', t('Delete this home'), t('Removes it for everyone, for good'), `<button class="btn s warn" data-a="askDelHome" type="button">${esc(t('Delete'))}</button>`) + hr : ''}${rowT('trash', t('Delete my account'), t('Removes you and everything you own'), `<button class="btn s warn" data-a="askDelMe" type="button">${esc(t('Delete'))}</button>`)}${hr}${rowT('shield', t('Privacy policy'), t('What we keep and who helps us run the app'), `<a class="btn s g" href="${(window.KAHAN_API || '') + '/privacy'}" target="_blank" rel="noopener">${esc(t('Open'))}</a>`)}${hr}${rowT('book', t('Terms of use'), '', `<a class="btn s g" href="${(window.KAHAN_API || '') + '/terms'}" target="_blank" rel="noopener">${esc(t('Open'))}</a>`)}`)
      + `<div class="px cp" style="text-align:center;margin-top:20px">Loci · ${esc(t('Made for families'))}</div>`,
    mounted: (el) => {
      el.querySelectorAll('img[data-blob]').forEach(async (im) => {
        try { im.src = await blobUrl(im.dataset.blob, 'home'); } catch {}
      });
    },
  };
};

Object.assign(A, {
  saveName: async () => { const n = F('s_name', S.me.name || '').trim(); if (!n) return; await setMyProfile(n); toast(t('Saved')); },
  uploadAvatar: async () => {
    const file = await pickFile('image/*'); if (!file) return;
    toast(t('Encrypting & uploading photo…'));
    try { const bytes = await shrinkImage(file, 480); await setMyAvatar(bytes); toast(t('Profile photo updated!')); }
    catch (e) { toast(e?.message || t('Could not upload photo')); }
  },
  removeAvatar: async () => { await removeMyAvatar(); toast(t('Profile photo removed')); },
  uploadHomePhoto: async () => {
    const file = await pickFile('image/*'); if (!file) return;
    toast(t('Encrypting family photo…'));
    try { const bytes = await shrinkImage(file, 1280); await C.setHomePhoto(bytes); toast(t('Family home photo updated!')); }
    catch (e) { toast(e?.message || t('Could not upload photo')); }
  },
  removeHomePhoto: async () => { await C.removeHomePhoto(); toast(t('Family photo removed')); },
  setModTog: async (d) => { const on = await LF.toggleModule(d.k); toast(on ? t('Enabled for family') : t('Hidden for family')); },
  setModPreset: async (d) => { await LF.applyModulePreset(d.v); toast(d.v === 'essentials' ? t('Switched to Essentials only') : t('All modules enabled')); },
  saveHome: async () => { const n = F('s_home', '').trim(); if (!n) return; await renameHome(n); toast(t('Saved')); },
  setLang: (d) => { setPref('lang', d.v); },
  setAiTier: (d) => { setPref('aiTier', d.v); toast(t('Privacy tier updated')); },
  setNudgeMin: (d) => { setPref('nudgeMin', parseInt(d.m || '15', 10) || 15); toast(t('Follow-up nudge timing saved')); },
  pref: async (d) => {
    const k = d.k;
    if (k === 'push') { try { if (push === 'on') { await disablePush(); push = 'off'; } else { await enablePush(); push = 'on'; toast(t('Reminders will reach this phone even when the app is closed.')); } } catch (e) { toast(e.message); } emit(); return; }
    if (k === 'dailyPlan') { setPref('dailyPlan', S.prefs.dailyPlan === false); await C.syncDailyPlanReminder(); toast(S.prefs.dailyPlan !== false ? t('11 PM Plan Tomorrow reminder ON') : t('11 PM reminder OFF')); return; }
    if (k === 'nudges') { setPref('nudges', S.prefs.nudges === false); return; }
    if (k === 'autoOuting') { if (S.prefs.autoOuting === false) S.prefs.bgNo = false; setPref('autoOuting', S.prefs.autoOuting === false); L.start(); return; }
    setPref(k, !S.prefs[k]); if (k === 'wrap') syncPrefs();
    if (k === 'voice' && S.prefs.voice) toast(t('Voice search is on.'));
  },
  sendTestPush: async () => {
    const r = await testPush();
    if (r.sent > 0) toast(t('Test notification sent!'));
    else toast(t('Could not deliver ({s}). Toggle notifications off and on again.', { s: r.results?.[0]?.status || 'no device' }));
  },
  exportData: () => {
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
