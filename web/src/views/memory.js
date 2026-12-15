import { S, emit, toast, memberById, firstName, nameOf, isManager, deleteRecord, activeMembers } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, go, sheetFrame, avById, backBar, field, input, textarea, select, seg, chips, toggle, empty } from '../ui.js';
import { t } from '../i18n.js';
import { esc, uid, ago, relDay, clockShort, shortDate, toLocalInput, fromLocalInput, dayKey } from '../util.js';
import * as D from '../data.js';
import { geoFromText } from '../loc.js';

const TYPE = (k) => D.MEM_TYPES.find((x) => x.k === k) || D.MEM_TYPES[0];
const NAMES = () => ({ place: t('Places'), dish: t('Dishes'), person: t('People'), lent: t('Lent and borrowed'), gift: t('Gifts'), service: t('Services') });
const ONE = () => ({ place: t('Place'), dish: t('Dish'), person: t('Person'), lent: t('Lent or borrowed'), gift: t('Gift'), service: t('Service') });
const HINT = () => ({ place: t('Restaurants, cafes, shops, trips'), dish: t('What was good, and where'), person: t('Names of managers, owners, doctors'), lent: t('Who has your things, and what you have borrowed'), gift: t('Ideas and gifts, with a reminder'), service: t('Plumber, tailor, electrician') });
const whereLabel = (d) => D.memById(d.placeRef)?.d.title || d.where || '';
const sub = (m) => {
  const d = m.d;
  if (d.type === 'place') return [d.area, d.status === 'went' ? t('You went') : d.planAt ? t('Going {x}', { x: relDay(d.planAt) }) : (d.dishes?.length ? t('Order {x}', { x: d.dishes[0] }) : '')].filter(Boolean).join(', ');
  if (d.type === 'dish') return [d.liked === false ? '' : t('Loved'), whereLabel(d)].filter(Boolean).join(' at ');
  if (d.type === 'person') return [d.role, whereLabel(d)].filter(Boolean).join(' · ');
  if (d.type === 'lent') return d.returned ? t('Back with you') : [d.dir === 'borrowed' ? t('Borrowed from {n}', { n: d.to || '…' }) : t('With {n}', { n: d.to || '…' }), d.returnBy ? t('back by {d}', { d: shortDate(d.returnBy) }) : ''].filter(Boolean).join(', ');
  if (d.type === 'gift') return [d.for && t('For {n}', { n: d.for }), d.remindAt && shortDate(d.remindAt)].filter(Boolean).join(', ');
  return [d.provider, d.phone].filter(Boolean).join(', ');
};
const row = (m) => `<button class="thing gl" data-a="mem" data-id="${m.id}" type="button"><span class="ib">${icon(TYPE(m.d.type).ic, 20, 1.9)}</span><span class="tt"><div class="t2">${esc(m.d.title)}${m.aud === 'me' ? ` <span class="cp">· ${esc(t('Only you'))}</span>` : ''}</div><div class="cp">${esc(sub(m) || ONE()[m.d.type])}</div></span>${icon('chev', 18, 2)}</button>`;

views.memory = (p) => {
  const type = p[0] && D.MEM_TYPES.some((x) => x.k === p[0]) ? p[0] : null, tab = F('mt', 'family'), q = F('mq', '');
  if (type) {
    const list = D.memoriesOf(type, tab);
    return { variant: 'mem', nav: 'k', title: NAMES()[type], html: backBar(NAMES()[type], `<button class="btn s ac" data-a="openMem" data-type="${type}" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>`, 'memory') + `<div class="px" style="margin-top:12px"><div class="h1 s">${esc(NAMES()[type])}</div><div class="sub">${esc(HINT()[type])}</div></div><div class="px" style="margin-top:14px">${seg('mt', [['family', t('Family')], ['mine', t('Mine')]], 'family')}</div><div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${list.length ? list.map(row).join('') : empty(TYPE(type).ic, t('Nothing here yet'), HINT()[type], btn(t('Add the first one'), 'openMem', { d: { type }, cls: 's' }))}</div>` };
  }
  const found = q ? D.search(q).filter((r) => r.kind === 'memory') : [];
  const go_ = D.didYouGo(), yes = D.needsMyYes();
  const counts = Object.fromEntries(D.MEM_TYPES.map((x) => [x.k, D.memoriesOf(x.k, tab).length]));
  const recent = D.memoriesOf(null, tab).slice(0, 5);
  const ask = (go_[0] && `<div class="gl gs card" style="margin:16px 22px 0;box-shadow:0 10px 34px rgba(90,70,160,.10),inset 0 0 0 1.5px rgba(245,181,68,.55)"><div class="lbl">${esc(t('Did you go?'))}</div><div class="t1" style="margin-top:4px">${esc(go_[0].d.title)}</div><div class="cp">${esc(t('You planned this for {d}.', { d: relDay(go_[0].d.planAt) + ', ' + clockShort(go_[0].d.planAt) }))}</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="went" data-id="${go_[0].id}" type="button">${esc(t('Yes, we went'))}</button><button class="btn s g" data-a="notWent" data-id="${go_[0].id}" type="button">${esc(t('Not yet'))}</button></div></div>`)
    || (yes[0] && `<div class="gl gs card" style="margin:16px 22px 0;box-shadow:0 10px 34px rgba(90,70,160,.10),inset 0 0 0 1.5px rgba(245,181,68,.55)"><div class="lbl">${esc(t('Needs your yes'))}</div><div class="t1" style="margin-top:4px">${esc(yes[0].d.title)}</div><div class="cp">${esc(t('{n} asks: are you in?', { n: firstName(yes[0].owner) }))}</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="rsvp" data-id="${yes[0].id}" data-v="in" type="button">${esc(t('I’m in'))}</button><button class="btn s g" data-a="rsvp" data-id="${yes[0].id}" data-v="maybe" type="button">${esc(t('Maybe'))}</button></div></div>`) || '';
  const body = q ? `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${found.length ? found.map(row).join('') : `<div class="cp" style="padding:8px 6px">${esc(t('Nothing in your memory about that yet.'))}</div>`}</div>`
    : `${ask}<div class="px" style="margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:12px">${D.MEM_TYPES.map((x) => `<button class="gl card s" data-a="memType" data-type="${x.k}" type="button" style="display:flex;flex-direction:column;gap:12px;min-height:118px"><span class="ib">${icon(x.ic, 21, 1.9)}</span><span><span class="t2" style="display:block">${esc(NAMES()[x.k])}</span><span class="cp">${esc(t('{n} saved', { n: counts[x.k] }))}</span></span></button>`).join('')}</div>
    ${recent.length ? `<div class="sec"><div class="t1">${esc(t('Lately'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:10px">${recent.map(row).join('')}</div>` : `<div class="px" style="margin-top:18px">${empty('mark', t('Your memory starts here'), t('Write down a cafe you want to try, the manager’s name, who has your drill.'))}</div>`}`;
  return { variant: 'mem', nav: 'k', title: t('Memory Bank'), keepScroll: true, html: backBar(t('Care'), `<button class="btn s ac" data-a="openMem" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>`, 'care') + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Memory Bank'))}</div></div>
    <div class="px" style="margin-top:14px">${seg('mt', [['family', t('Family')], ['mine', t('Mine')]], 'family')}</div>
    <div class="sr gl" style="margin-top:14px">${icon('search', 20, 2)}<input id="f_mq" data-f="mq" data-live="refresh" value="${esc(q)}" placeholder="${esc(t('Who was the manager at Cafe Mocha?'))}" autocomplete="off" aria-label="${esc(t('Search your memory'))}" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:16px;font-weight:500;color:var(--ink);outline:none"></div>${body}` };
};

views.mem = (p) => {
  const m = D.memById(p[0]); if (!m) return { html: backBar('', '', 'memory') + empty('mark', t('Not found'), t('It may have been removed.'), btn(t('Back to Memory'), 'goto', { d: { to: 'memory' } })), nav: null, variant: 'mem' };
  const d = m.d, mine = m.owner === S.me.id, canEdit = mine || isManager();
  const line = (ic, txt) => txt ? `<div class="row" style="gap:10px;align-items:flex-start;margin-top:10px">${icon(ic, 18, 2)}<div class="bd" style="flex:1">${txt}</div></div>` : '';
  let extra = '';
  if (d.type === 'place') {
    const dishes = [...new Set([...(d.dishes || []), ...D.linked(m, 'dish').map((x) => x.d.title)])], ppl = D.linked(m, 'person');
    const rs = D.rsvps(m.id), plan = d.planAt ? `<div class="gl card s" style="margin:16px 22px 0"><div class="lbl">${esc(d.status === 'went' ? t('You went') : t('The plan'))}</div><div class="t2" style="margin-top:2px">${esc(relDay(d.planAt))}, ${esc(clockShort(d.planAt))}</div>${d.askIn && rs.length ? `<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">${rs.map((r) => `<span class="pill ${r.d.answer === 'in' ? 'ac' : ''}">${esc(firstName(r.owner))}: ${esc(r.d.answer === 'in' ? t('In') : r.d.answer === 'maybe' ? t('Maybe') : t('No'))}</span>`).join('')}</div>` : ''}
      ${!mine && d.askIn && d.planAt > Date.now() - 36e5 ? `<div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="rsvp" data-id="${m.id}" data-v="in" type="button">${esc(t('I’m in'))}</button><button class="btn s g" data-a="rsvp" data-id="${m.id}" data-v="maybe" type="button">${esc(t('Maybe'))}</button><button class="btn s g" data-a="rsvp" data-id="${m.id}" data-v="no" type="button">${esc(t('No'))}</button></div>` : ''}
      ${mine && !d.status && d.planAt - Date.now() < 2 * 36e5 ? `<div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="went" data-id="${m.id}" type="button">${esc(t('Yes, we went'))}</button><button class="btn s g" data-a="notWent" data-id="${m.id}" type="button">${esc(t('Not yet'))}</button></div>` : ''}</div>` : '';
    extra = `${plan}${dishes.length ? `<div class="sec"><div class="t2">${esc(t('What to order'))}</div></div><div class="px stripe">${dishes.map((x) => `<span class="chip">${icon('food', 15, 2)}${esc(x)}</span>`).join('')}</div>` : ''}${ppl.length ? `<div class="sec"><div class="t2">${esc(t('People there'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:10px">${ppl.map(row).join('')}</div>` : ''}
      <div class="px" style="margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn g s" data-a="openMem" data-type="dish" data-place="${m.id}" type="button">${icon('food', 16, 2)}${esc(t('Add a dish'))}</button><button class="btn g s" data-a="openMem" data-type="person" data-place="${m.id}" type="button">${icon('user', 16, 2)}${esc(t('Add a person'))}</button></div>
      ${!d.geo ? `<div class="px" style="margin-top:10px"><button class="btn g s w" data-a="pinHere" data-id="${m.id}" type="button">${icon('pin', 16, 2)}${esc(t('I am here: remind us when we come back'))}</button></div>` : `<div class="px cp" style="margin-top:12px;display:flex;gap:6px;align-items:center">${icon('pin', 14, 2)}${esc(t('Pinned. You will get a quiet reminder when you are near.'))}</div>`}`;
  }
  if (d.type === 'lent' && !d.returned) extra = `<div class="px" style="margin-top:16px"><button class="btn w" data-a="gotBack" data-id="${m.id}" type="button">${icon('check', 18, 2.4)}${esc(d.dir === 'borrowed' ? t('I gave it back') : t('I got it back'))}</button></div>`;
  const place = D.memById(d.placeRef);
  return {
    variant: 'mem', nav: null, title: d.title,
    html: backBar('', canEdit ? `<div class="row" style="gap:8px">${gb('edit', 'openMem', { label: t('Edit'), d: { id: m.id } })}${gb('trash', 'askDelMem', { label: t('Delete'), d: { id: m.id } })}</div>` : '<span style="width:44px"></span>', 'memory')
      + `<div class="px" style="margin-top:12px"><div class="row" style="gap:8px;flex-wrap:wrap">${pill(icon(TYPE(d.type).ic, 14, 2) + esc(ONE()[d.type]), 'ac')}${pill(icon(m.aud === 'me' ? 'lockc' : 'people', 14, 2) + esc(m.aud === 'me' ? t('Only you') : t('Family')))}</div><div class="h1 s" style="margin-top:12px">${esc(d.title)}</div><div class="cp" style="margin-top:4px">${esc(t('Added by {n}, {a}', { n: nameOf(m.owner), a: ago(m.created) }))}</div></div>
      <div class="px">${line('pin', esc(d.area || ''))}${place && d.type !== 'place' ? `<button class="link" data-a="mem" data-id="${place.id}" type="button" style="margin-top:10px;display:block">${esc(t('At {x}', { x: place.d.title }))}</button>` : ''}${d.where && d.type !== 'place' ? line('pin', esc(d.where)) : ''}${line('user', d.role ? esc(d.role) : '')}${line('phone', d.phone ? `<a class="link" href="tel:${esc(d.phone)}">${esc(d.phone)}</a>` : '')}${line('user', d.provider ? esc(d.provider) : '')}${line('gift', d.for ? esc(t('For {n}', { n: d.for })) + (d.occasion ? ', ' + esc(d.occasion) : '') : '')}${line('clock', d.returnBy && !d.returned ? esc(t('Back by {d}', { d: shortDate(d.returnBy) })) : d.returned ? esc(t('Back with you')) : '')}${line('book', d.notes ? esc(d.notes) : '')}</div>${extra}`,
  };
};

const blank = (type, o = {}) => ({ m_type: type, m_title: o.title || '', m_area: o.area || '', m_where: o.where || '', m_notes: o.notes || '', m_dishes: (o.dishes || []).join(', '), m_geo: o.geo ? `${o.geo.lat}, ${o.geo.lng}` : '', m_plan: o.planAt ? toLocalInput(o.planAt) : '', m_ask: o.askIn ?? true, m_place: o.placeRef || '', m_role: o.role || '', m_phone: o.phone || '', m_to: o.to || '', m_dir: o.dir || 'lent', m_back: o.returnBy ? dayKey(o.returnBy) : '', m_for: o.for || '', m_occ: o.occasion || '', m_remind: o.remindAt ? dayKey(o.remindAt) : '', m_yearly: !!o.yearly, m_prov: o.provider || '', m_liked: o.liked === false ? 'no' : 'yes', m_aud: o.aud || (['lent', 'gift'].includes(type) ? 'me' : 'home') });
const day9 = (s) => (s ? new Date(s + 'T09:00:00').getTime() : null);
sheets.memAdd = (sh) => {
  const type = F('m_type', 'place'), editing = sh.id && D.memById(sh.id), places = D.memories().filter((x) => x.d.type === 'place');
  const whereFields = `${field(t('Where?'), input('m_where', { ph: t('Cafe Mocha, City Hospital, Sharma Kirana…') }))}${places.length ? field(t('Or link a saved place (optional)'), select('m_place', [['', t('None — use custom “Where?” above')], ...places.map((x) => [x.id, x.d.title])], '')) : ''}`;
  const f = {
    place: () => `${field(t('Name of the place'), input('m_title', { ph: t('Cafe Mocha, Anna’s Biryani'), enter: 'saveMem' }))}${field(t('Area'), input('m_area', { ph: t('Kalavad Road') }))}${field(t('What to order'), input('m_dishes', { ph: t('Peri-peri fries, cold coffee') }))}
      <div class="fld"><span class="lbl">${esc(t('Want to go?'))}</span><input class="inp" style="margin-top:6px" id="f_m_plan" data-f="m_plan" type="datetime-local" value="${esc(F('m_plan', ''))}"><div class="cp" style="margin:6px 4px 0">${esc(t('We will ask “Did you go?” a couple of hours later.'))}</div></div>
      ${F('m_plan') && F('m_aud') !== 'me' ? `<div class="row2 gl card s" style="margin-top:12px"><div class="t2">${esc(t('Ask the family: are you in?'))}</div>${toggle('m_ask', F('m_ask', true))}</div>` : ''}
      ${field(t('Pin it (optional)'), `<div class="row" style="gap:8px"><input class="inp" id="f_m_geo" data-f="m_geo" placeholder="${esc(t('Paste a map link'))}" value="${esc(F('m_geo', ''))}" style="flex:1"><button class="btn g s" data-a="geoHere" type="button">${icon('pin', 15, 2)}${esc(t('Here'))}</button></div>`)}`,
    dish: () => `${field(t('Dish'), input('m_title', { ph: t('Peri-peri fries'), enter: 'saveMem' }))}${whereFields}${field(t('How was it?'), seg('m_liked', [['yes', t('Loved it')], ['no', t('Not for me')]], 'yes'))}`,
    person: () => `${field(t('Name'), input('m_title', { ph: t('Rohit'), enter: 'saveMem' }))}${field(t('Who are they?'), input('m_role', { ph: t('Manager, owner, doctor, teacher') }))}${whereFields}${field(t('Phone (optional)'), input('m_phone', { type: 'tel', inputmode: 'tel' }))}`,
    lent: () => `${field(t('What is it?'), input('m_title', { ph: t('Drill machine, book, umbrella'), enter: 'saveMem' }))}${field(t('Which way?'), seg('m_dir', [['lent', t('I lent it')], ['borrowed', t('I borrowed it')]], 'lent'))}${field(t('Who?'), input('m_to', { ph: t('Sharma uncle') }))}${field(t('Remind me to ask by (optional)'), `<input class="inp" id="f_m_back" data-f="m_back" type="date" value="${esc(F('m_back', ''))}">`)}`,
    gift: () => `${field(t('Gift or idea'), input('m_title', { ph: t('Silk saree for Aunty'), enter: 'saveMem' }))}${field(t('For whom?'), input('m_for', { ph: t('Aunty') }))}${field(t('Occasion'), input('m_occ', { ph: t('Birthday') }))}${field(t('Remind me on'), `<input class="inp" id="f_m_remind" data-f="m_remind" type="date" value="${esc(F('m_remind', ''))}">`)}<div class="row2 gl card s" style="margin-top:12px"><div class="t2">${esc(t('Every year'))}</div>${toggle('m_yearly', F('m_yearly', false))}</div>`,
    service: () => `${field(t('Kind of help'), input('m_title', { ph: t('Plumber, tailor, AC repair'), enter: 'saveMem' }))}${field(t('Name'), input('m_prov', { ph: t('Raju') }))}${field(t('Phone'), input('m_phone', { type: 'tel', inputmode: 'tel' }))}${field(t('Area'), input('m_area'))}`,
  }[type];
  return sheetFrame(`<div class="row2"><div class="t1">${esc(editing ? t('Edit memory') : t('Add to Memory Bank'))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    ${editing ? '' : `<div style="margin-top:12px">${chips('m_type', D.MEM_TYPES.map((x) => [x.k, ONE()[x.k], x.ic]), 'place')}</div>`}
    ${f()}${field(t('Notes (optional)'), textarea('m_notes', { rows: 2, ph: t('Anything worth remembering') }))}
    <div class="fld"><span class="lbl">${esc(t('Who can see it'))}</span><div style="margin-top:6px">${seg('m_aud', [['home', t('Family')], ['me', t('Only me')]], 'home')}</div></div>
    <div style="margin-top:18px">${btn(editing ? t('Save changes') : t('Save to memory'), 'saveMem', { cls: 'w', dis: !F('m_title', '').trim(), needs: 'm_title' })}</div>${S.info?.limits?.memories != null ? `<div class="cp" style="margin:10px 4px 0">${esc(t('{n} of {m} memories on the Free plan', { n: S.info.usage.memories, m: S.info.limits.memories }))}</div>` : ''}`);
};
Object.assign(A, {
  memType: (d) => go('memory/' + d.type),
  openMem: (d) => {
    const m = d.id && D.memById(d.id), type = m ? m.d.type : d.type || (S.route?.name === 'memory' && S.route.p[0]) || 'place';
    resetF(m ? blank(type, { ...m.d, aud: m.aud }) : { ...blank(type, { placeRef: d.place || '' }) });
    openSheet('memAdd', { id: m?.id });
  },
  geoHere: () => navigator.geolocation?.getCurrentPosition((p) => { setF('m_geo', `${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`); emit(); }, () => toast(t('Could not find where you are. Turn on location and try again.'))),
  pinHere: (d) => navigator.geolocation?.getCurrentPosition(async (p) => { const m = D.memById(d.id); await D.saveMemory(m.id, { ...m.d, geo: { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) } }, { aud: m.aud }); toast(t('Pinned')); }, () => toast(t('Could not find where you are. Turn on location and try again.'))),
  saveMem: async () => {
    const type = F('m_type', 'place'), title = F('m_title', '').trim(); if (!title) return;
    const old = S.ui.sheet?.id && D.memById(S.ui.sheet.id), aud = old ? old.aud : F('m_aud', 'home'), prev = old?.d || {};
    const d = { ...prev, type, title, notes: F('m_notes', '').trim() };
    if (type === 'place') { const g = geoFromText(F('m_geo', '')); Object.assign(d, { area: F('m_area', '').trim(), dishes: F('m_dishes', '').split(',').map((x) => x.trim()).filter(Boolean), geo: g || prev.geo || null, planAt: F('m_plan') ? fromLocalInput(F('m_plan')) : null, askIn: aud !== 'me' && !!F('m_plan') && F('m_ask', true), planOwner: S.me.id }); if (d.planAt !== prev.planAt) delete d.status; }
    if (type === 'dish') Object.assign(d, { placeRef: F('m_place') || null, where: F('m_where', '').trim(), liked: F('m_liked', 'yes') === 'yes' });
    if (type === 'person') Object.assign(d, { role: F('m_role', '').trim(), placeRef: F('m_place') || null, where: F('m_where', '').trim(), phone: F('m_phone', '').trim() });
    if (type === 'lent') Object.assign(d, { dir: F('m_dir', 'lent'), to: F('m_to', '').trim(), returnBy: day9(F('m_back')) });
    if (type === 'gift') Object.assign(d, { for: F('m_for', '').trim(), occasion: F('m_occ', '').trim(), remindAt: day9(F('m_remind')), yearly: !!F('m_yearly', false) });
    if (type === 'service') Object.assign(d, { provider: F('m_prov', '').trim(), phone: F('m_phone', '').trim(), area: F('m_area', '').trim() });
    closeSheet(); const id = await D.saveMemory(old?.id, d, { aud });
    toast(old ? t('Saved') : t('Saved to Memory Bank')); if (!old) go('mem/' + id);
  },
  askDelMem: (d) => openSheet('confirm', { title: t('Delete this memory?'), sub: t('It will be removed for everyone who can see it.'), act: 'delMem', id: d.id, label: t('Delete') }),
  delMem: async (d) => { closeSheet(); await deleteRecord(d.id); go('memory', true); toast(t('Deleted')); },
  gotBack: async (d) => { const m = D.memById(d.id); await D.saveMemory(m.id, { ...m.d, returned: true }, { aud: m.aud }); toast(t('Marked as returned')); },
  went: (d) => { const m = D.memById(d.id); resetF({ w_dishes: '', w_liked: 'yes', w_notes: '' }); openSheet('went', { id: m.id }); },
  saveWent: async () => {
    const m = D.memById(S.ui.sheet.id), dishes = F('w_dishes', '').split(',').map((x) => x.trim()).filter(Boolean);
    closeSheet(); await D.saveMemory(m.id, { ...m.d, status: 'went', wentAt: Date.now(), dishes: [...new Set([...(m.d.dishes || []), ...dishes])], notes: [m.d.notes, F('w_notes', '').trim()].filter(Boolean).join('\n') }, { aud: m.aud });
    toast(t('Nice. Saved to your memory.'));
  },
  notWent: (d) => openSheet('notWent', { id: d.id }),
  laterWent: async (d) => {
    const m = D.memById(S.ui.sheet.id); closeSheet();
    if (d.v === 'drop') { await D.saveMemory(m.id, { ...m.d, status: 'not' }, { aud: m.aud }); toast(t('Dropped')); return; }
    const step = d.v === 'week' ? 7 : 1; let at = m.d.planAt; while (at < Date.now()) at += step * 864e5;
    await D.saveMemory(m.id, { ...m.d, planAt: at }, { aud: m.aud }); toast(t('I will ask again {d}.', { d: relDay(at + 2 * 36e5) }));
  },
});
sheets.went = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('How was it?'))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div><div class="sub">${esc(D.memById(S.ui.sheet.id)?.d.title || '')}</div>${field(t('What did you have?'), input('w_dishes', { ph: t('Peri-peri fries, cold coffee') }))}${field(t('Anything to remember'), textarea('w_notes', { rows: 2, ph: t('The manager is Rohit. Parking is behind the building.') }))}<div style="margin-top:18px">${btn(t('Save to memory'), 'saveWent', { cls: 'w' })}</div>`);
sheets.notWent = () => sheetFrame(`<div class="t1">${esc(t('Not yet?'))}</div><div class="sub">${esc(t('When should I ask again?'))}</div><div style="display:flex;flex-direction:column;gap:10px;margin-top:16px"><button class="btn" data-a="laterWent" data-v="tomorrow" type="button">${esc(t('Tomorrow'))}</button><button class="btn g" data-a="laterWent" data-v="week" type="button">${esc(t('Next week'))}</button><button class="btn txt" data-a="laterWent" data-v="drop" type="button">${esc(t('We are not going'))}</button></div>`);
