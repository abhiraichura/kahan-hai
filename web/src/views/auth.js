// Welcome, sign-in (email/username + password default for testing, phone + OTP kept intact), keys and recovery code, making or joining a home.
import { S, emit, toast, setPref, requestCode, verifyCode, loginWithPassword, registerWithPassword, createIdentity, unlockWithCode, freshKeys, afterSignIn, createHome, joinWithLink, refreshMe, signOut } from '../state.js';
import { A, views, F, setF, resetF, input, btn, field, seg, chips, icon, go } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { house } from '../art/draw.js';
import { PRESETS } from '../data.js';
import { kv } from '../db.js';
import { normCode } from '../crypto.js';
import { api } from '../api.js';

const brand = () => `<div style="width:150px;height:130px;margin:0 auto">${house([], null, '4 8 332 286', true)}</div>`;
const hero = (title, sub) => `<div style="padding:calc(34px + env(safe-area-inset-top)) 26px 0;text-align:center">${brand()}<div class="h1 s" style="margin-top:6px">${title}</div><div class="sub" style="margin-top:8px">${sub}</div></div>`;
const lang = () => `<div class="px" style="margin-top:18px">${seg('lang', [['en', 'English'], ['hi', 'हिन्दी']], S.prefs.lang)}</div>`;
const inviteBanner = () => (sessionStorage.getItem('kh.invite') ? `<div class="banner" style="margin-top:16px">${esc(t('You were invited to a home. Sign in and the person who invited you will be asked to say yes.'))}</div>` : '');
const privacy = () => `<div class="row cp" style="gap:10px;margin:22px 30px 0;align-items:flex-start"><span style="flex:none;margin-top:1px">${icon('shield', 17, 1.9)}</span><span>${esc(t('Everything you add is sealed on your phone before it is sent. We cannot read it, and we never sell it.'))}</span></div>`;
const step = () => S.ui.auth?.step || (S.stage === 'unlock' ? 'unlock' : S.stage === 'profile' ? 'name' : 'password');
const homeless = () => S.stage === 'ready' && !S.hid;

views.auth = (r) => {
  if (r.name === 'join' && r.p[0]) { sessionStorage.setItem('kh.invite', r.p[0]); if (S.stage === 'ready') { setTimeout(() => A.doJoin(), 0); } }
  const s = homeless() ? (S.homes.some((h) => h.status === 'pending') ? 'pending' : (S.ui.auth?.step === 'home' || S.ui.auth?.step === 'link' ? S.ui.auth.step : 'home')) : step();
  const pwMode = F('pw_mode', 'in');
  const pages = {
    password: () => `${hero(t('Kahan Hai'), t('Where is everything? Your family’s home, kept together.'))}${lang()}${inviteBanner()}
      <div class="px" style="margin-top:18px">
        ${seg('pw_mode', [['in', t('Sign in')], ['up', t('Create account')]], 'in')}
        ${field(t('Email or username'), input('login', { ph: 'abhi or abhi@example.com', auto: 'username', enter: 'submitPassword' }))}
        ${field(t('Password'), input('password', { type: 'password', ph: '••••••', auto: pwMode === 'up' ? 'new-password' : 'current-password', enter: 'submitPassword' }), pwMode === 'up' ? t('At least 6 characters.') : '')}
        <div style="margin-top:18px">${btn(pwMode === 'up' ? t('Create account') : t('Sign in'), 'submitPassword', { cls: 'w ac', dis: S.ui.busy })}</div>
        <div style="text-align:center;margin-top:10px"><button class="btn txt" data-a="usePhoneAuth" type="button">${esc(t('Use phone number & code instead'))}</button></div>
      </div>${privacy()}`,
    phone: () => `${hero(t('Kahan Hai'), t('Where is everything? Your family’s home, kept together.'))}${lang()}${inviteBanner()}
      <div class="px" style="margin-top:20px">${field(t('Your phone number'), input('phone', { type: 'tel', inputmode: 'tel', ph: '+91 98765 43210', auto: 'tel', enter: 'sendCode', def: '+91 ' }), t('We will send you a code to sign in. Include the country code.'))}
      <div style="margin-top:18px">${btn(t('Send code'), 'sendCode', { cls: 'w', dis: S.ui.busy })}</div>
      <div style="text-align:center;margin-top:10px"><button class="btn txt" data-a="usePasswordAuth" type="button">${esc(t('Use email / username & password instead'))}</button></div></div>${privacy()}${S.cfg?.otp === 'dev' ? `<div class="banner" style="margin-top:20px">${esc(t('Test mode: the code will be shown on screen. Add an SMS provider before real use.'))}</div>` : ''}`,
    code: () => `${hero(t('Enter the code'), t('We sent a 6 digit code to {n}.', { n: F('phone') }))}
      <div class="px" style="margin-top:22px">${S.ui.auth?.dev ? `<button class="gl gs card s w" data-a="fillCode" type="button" style="width:100%;margin-bottom:14px"><div class="lbl">${esc(t('Test mode'))}</div><div class="t2">${esc(t('Your code is {c}. Tap to fill it in.', { c: S.ui.auth.dev }))}</div></button>` : ''}
      ${input('code', { inputmode: 'numeric', cls: 'code', ph: '••••••', max: 6, auto: 'one-time-code', enter: 'checkCode' })}
      <div style="margin-top:18px">${btn(t('Continue'), 'checkCode', { cls: 'w', dis: S.ui.busy })}</div>
      <div class="row2" style="margin-top:12px"><button class="btn txt" data-a="authBack" type="button">${esc(t('Change number'))}</button><button class="btn txt" data-a="sendCode" type="button">${esc(t('Send again'))}</button></div></div>`,
    name: () => `${hero(t('What should your family call you?'), t('This is the name they will see.'))}
      <div class="px" style="margin-top:22px">${input('name', { ph: t('Your name'), max: 30, auto: 'given-name', enter: 'makeKeys' })}<div style="margin-top:18px">${btn(t('Continue'), 'makeKeys', { cls: 'w', dis: S.ui.busy })}</div></div>${privacy()}`,
    recovery: () => `<div style="padding:calc(34px + env(safe-area-inset-top)) 26px 0"><div class="ib" style="width:56px;height:56px;border-radius:18px;background:var(--mg-t);color:#8A5A10">${icon('key', 26, 1.9)}</div>
      <div class="h1 s" style="margin-top:16px">${esc(t('Keep this recovery code'))}</div><div class="sub">${esc(t('Your things are sealed with a key that lives only on this phone. If you get a new phone, this code opens them again. Write it down and keep it safe.'))}</div></div>
      <div class="px" style="margin-top:20px"><div class="gl gs card" style="text-align:center"><div class="mono" style="font-size:26px;font-weight:600;letter-spacing:.08em;line-height:1.5" id="reccode" data-code="${esc(S.ui.auth.code)}">${esc(S.ui.auth.code.split('-').slice(0, 3).join(' '))}<br>${esc(S.ui.auth.code.split('-').slice(3).join(' '))}</div></div>
      <div class="row" style="gap:10px;margin-top:12px"><button class="btn s g" data-a="copyCode" type="button" style="flex:1">${icon('link', 16, 2)}${esc(t('Copy'))}</button><button class="btn s g" data-a="shareCode" type="button" style="flex:1">${icon('share', 16, 2)}${esc(t('Share'))}</button></div>
      <label class="row" style="gap:12px;margin-top:20px;align-items:flex-start"><input type="checkbox" data-f="saved" data-change="refresh" id="f_saved" ${F('saved') ? 'checked' : ''} style="width:22px;height:22px;margin-top:2px;accent-color:#6A55E8"><span class="bd">${esc(t('I have saved this code somewhere safe.'))}</span></label>
      <div style="margin-top:16px">${btn(t('Continue'), 'savedCode', { cls: 'w', dis: !F('saved') })}</div>
      <div class="cp" style="margin-top:12px">${esc(t('Without it, an adult in your family can still share access with your new phone.'))}</div></div>`,
    unlock: () => `${hero(t('Welcome back'), t('Enter your recovery code to open your things on this phone.'))}
      <div class="px" style="margin-top:22px">${input('rcode', { ph: 'ABCD-EFGH-JKMN-PQRS-TVWX', cls: 'mono', enter: 'doUnlock', auto: 'off' })}<div style="margin-top:18px">${btn(t('Open my things'), 'doUnlock', { cls: 'w', dis: S.ui.busy })}</div>
      <div class="gl gs card s" style="margin-top:22px"><div class="t2">${esc(t('No recovery code?'))}</div><div class="cp" style="margin:4px 0 12px">${esc(t('Start fresh on this phone. An adult in your family taps “Share access” and everything opens again.'))}</div>${btn(t('Ask my family'), 'doFresh', { cls: 's g' })}</div>
      <div style="margin-top:8px"><button class="btn txt" data-a="signOut" type="button">${esc(t('Use a different account'))}</button></div></div>`,
    home: () => `${hero(t('Set up your home'), t('Give it a name and pick the rooms. You can change these any time.'))}
      <div class="px" style="margin-top:20px">${field(t('Name of your home'), input('hname', { ph: t('Sharma Niwas'), max: 40, auto: 'off' }))}
      <div class="fld"><span class="lbl">${esc(t('Rooms (up to 5 on the Free plan)'))}</span><div class="stripe" style="margin-top:8px">${PRESETS.map((p) => `<button type="button" class="chip ${(F('rooms') || ['kitchen', 'living', 'bedroom']).includes(p.key) ? 'on' : ''}" data-a="toggleRoom" data-v="${p.key}">${esc(t(p.name))}</button>`).join('')}</div></div>
      <div style="margin-top:22px">${btn(t('Create my home'), 'doCreateHome', { cls: 'w', dis: S.ui.busy })}</div>
      <div class="row2" style="margin-top:10px"><button class="btn txt" data-a="haveLink" type="button">${esc(t('I have an invite link'))}</button><button class="btn txt" data-a="signOut" type="button">${esc(t('Sign out'))}</button></div></div>`,
    link: () => `${hero(t('Join your family'), t('Paste the invite link or scan the QR code they showed you.'))}
      <div class="px" style="margin-top:22px">${input('invite', { ph: 'https://…/#/join/…', enter: 'doJoin' })}<div style="margin-top:18px">${btn(t('Ask to join'), 'doJoin', { cls: 'w' })}</div><div style="margin-top:8px"><button class="btn txt" data-a="newHome" type="button">${esc(t('Make my own home instead'))}</button></div></div>`,
    pending: () => `${hero(t('Waiting for a yes'), t('An adult in the family has been asked to let you in. This page opens by itself when they do.'))}
      <div class="px" style="margin-top:24px;text-align:center"><div class="gl gs card"><div class="orb" style="width:84px;height:84px;margin-bottom:14px" ></div><div class="t2">${esc(t('You can close this app. We will let you know.'))}</div></div>
      <div class="row2" style="margin-top:14px"><button class="btn txt" data-a="checkPending" type="button">${esc(t('Check again'))}</button><button class="btn txt" data-a="signOut" type="button">${esc(t('Sign out'))}</button></div></div>`,
  };
  const pg = pages[s]; const html = (pg || pages.password)();
  return { html, variant: s === 'recovery' ? 'mem' : s === 'home' || s === 'link' ? 'bed' : '', mounted: () => { if (s === 'pending') clearTimeout(S.ui.pt), (S.ui.pt = setTimeout(A.checkPending, 4000)); } };
};
const setStep = (step, extra = {}) => { S.ui.auth = { ...(S.ui.auth || {}), step, ...extra }; emit(); };
const busy = async (fn) => { S.ui.busy = true; emit(); try { return await fn(); } finally { S.ui.busy = false; emit(); } };

Object.assign(A, {
  usePhoneAuth: () => setStep('phone'),
  usePasswordAuth: () => setStep('password'),
  submitPassword: () => busy(async () => {
    const login = F('login', '').trim(), password = F('password', ''), mode = F('pw_mode', 'in');
    if (!login || !password) { toast(t('Enter your email/username and password.')); return; }
    try {
      if (mode === 'up') await registerWithPassword(login, password);
      else await loginWithPassword(login, password);
    } catch (e) { toast(e.message); return; }
    setF('password', ''); S.ui.auth = null;
    if (S.stage === 'profile') { const n = await kv.get('name'); if (n) setF('name', n); }
    emit();
  }),
  sendCode: () => busy(async () => { const r = await requestCode(F('phone')); setStep('code', { dev: r.dev_code }); setF('code', ''); }),
  authBack: () => setStep('phone'),
  fillCode: () => { setF('code', S.ui.auth.dev); emit(); },
  checkCode: () => busy(async () => {
    try { await verifyCode(F('phone'), F('code')); } catch (e) { toast(e.message); return; }
    S.ui.auth = null;
    if (S.stage === 'profile') { const n = await kv.get('name'); if (n) setF('name', n); }
    emit();
  }),
  makeKeys: () => busy(async () => { const n = F('name', '').trim(); if (!n) { toast(t('Please type your name.')); return; } const code = await createIdentity(n); resetF({}); setStep('recovery', { code }); }),
  copyCode: async () => { try { await navigator.clipboard.writeText(S.ui.auth.code); toast(t('Copied')); } catch { toast(t('Select the code and copy it.')); } },
  shareCode: async () => { try { if (navigator.share) await navigator.share({ title: 'Kahan Hai recovery code', text: S.ui.auth.code }); else A.copyCode(); } catch {} },
  savedCode: () => busy(async () => {
    S.ui.auth = null; resetF({});
    if (sessionStorage.getItem('kh.invite')) { await afterSignIn(); S.ui.auth = null; return; }
    S.stage = 'ready'; await refreshMe(); if (!S.hid) setStep('home');
  }),
  doUnlock: () => busy(async () => { try { await unlockWithCode(F('rcode')); S.ui.auth = null; } catch (e) { toast(e.message); } }),
  doFresh: () => busy(async () => { const code = await freshKeys(); S.stage = 'profile'; setStep('recovery', { code }); setF('saved', false); }),
  toggleRoom: (d) => { const cur = F('rooms') || ['kitchen', 'living', 'bedroom']; const next = cur.includes(d.v) ? cur.filter((x) => x !== d.v) : cur.length >= 5 ? cur : [...cur, d.v]; setF('rooms', next); emit(); },
  doCreateHome: () => busy(async () => {
    const name = F('hname', '').trim() || t('Our home'), keys = F('rooms') || ['kitchen', 'living', 'bedroom'];
    const rooms = PRESETS.filter((p) => keys.includes(p.key)).map((p) => ({ name: t(p.name) === p.name ? p.name : p.name, preset: p.key, shelves: p.shelves }));
    await createHome(name, rooms); S.ui.auth = null; resetF({}); go('home', true);
  }),
  haveLink: () => setStep('link'), newHome: () => setStep('home'),
  doJoin: () => busy(async () => {
    let code = sessionStorage.getItem('kh.invite'); const typed = F('invite', '');
    if (typed) { const m = typed.match(/join\/([\w-]+\.[\w-]+)/); code = m ? m[1] : typed.trim(); }
    if (!code || !code.includes('.')) { toast(t('That invite link does not look right.')); return; }
    sessionStorage.removeItem('kh.invite'); S.ui.auth = null;
    try { await joinWithLink(code); toast(t('Asked to join. Waiting for a yes.')); } catch (e) { toast(e.message); }
    go('home', true); emit();
  }),
  checkPending: async () => { if (!homeless() || !S.homes.some((h) => h.status === 'pending')) return; await refreshMe(); if (S.hid) go('home', true); else emit(); },
  signOut: () => signOut(),
});
