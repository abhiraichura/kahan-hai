// Rooms, shelves, things: look at a cupboard, add by saying/snapping/typing, move, see who moved it.
import { S, emit, toast, memberById, firstName, isManager, homeName } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, go, back, sheetFrame, avById, backBar, field, input, textarea, select, chips, toggle, empty, seg } from '../ui.js';
import { t } from '../i18n.js';
import { esc, uid, ago, relDay, clockShort, shortDate, toLocalInput } from '../util.js';
import { cupboard, objSvg } from '../art/draw.js';
import * as D from '../data.js';
import { blobUrl, putBlob, delBlob, deleteRecord, putRecord } from '../state.js';
import { shrinkImage, pickFile } from '../media.js';
import { listen, stopListen } from './home.js';

const meter = (kind) => {
  const u = S.info?.usage, l = S.info?.limits; if (!u || !l || l[kind] == null) return '';
  const label = { things: t('things'), rooms: t('rooms'), memories: t('memories') }[kind];
  return `<div class="cp" style="margin:10px 4px 0;display:flex;gap:6px;align-items:center">${icon('spark', 14, 2)}${esc(t('{n} of {m} {x} on the Free plan', { n: u[kind], m: l[kind], x: label }))}</div>`;
};
const roomOpts = () => D.rooms().map((r) => [r.id, D.roomName(r)]);
const shelfOpts = (roomId) => D.shelvesOf(D.roomById(roomId)).map((s) => [s, D.shelfName(s)]);
const canDelete = (rec) => isManager() || rec.owner === S.me.id;

// ---------- one room
views.room = (p) => {
  const r = D.roomById(p[0]); if (!r) return { html: backBar('', '', 'home') + empty('home', t('That room is gone'), '', btn(t('Back to home'), 'goHome')), nav: null };
  const items = D.thingsIn(r.id), shelves = D.shelvesOf(r).map((s) => ({ name: D.shelfName(s), key: s, items: items.filter((x) => x.d.shelf === s).map((x) => ({ id: x.id, key: D.objKey(x.d.name), name: x.d.name })) }));
  const loose = items.filter((x) => !D.shelvesOf(r).includes(x.d.shelf));
  const list = items.length ? items.sort((a, b) => a.d.name.localeCompare(b.d.name)).map((x) => `<button class="thing gl" data-a="thing" data-id="${x.id}" type="button"><span class="ib">${objSvg(D.objKey(x.d.name), 34, 28)}</span><span class="tt"><div class="t2">${esc(x.d.name)}${x.aud === 'me' ? ` <span class="cp">· ${esc(t('Only you'))}</span>` : ''}</div><div class="cp">${esc(x.d.shelf ? D.shelfName(x.d.shelf) : t('Somewhere in the room'))}</div></span>${x.d.low ? pill(t('Low'), 'mg') : icon('chev', 18, 2)}</button>`).join('') : `<div class="cp" style="padding:10px 6px">${esc(t('Nothing here yet. Add the first thing and say where it is.'))}</div>`;
  return {
    variant: 'bed', title: D.roomName(r), nav: null,
    html: backBar(D.roomName(r), isManager() ? gb('gear', 'roomSettings', { label: t('Room settings'), d: { id: r.id } }) : '<span style="width:44px"></span>', 'home')
      + `<div class="px" style="margin-top:14px"><div class="h1 s">${esc(D.roomName(r))}</div><div class="sub">${esc(t('{n} things', { n: items.length }))}</div></div>`
      + `<div style="margin:14px 22px 0">${cupboard(shelves, S.ui.hl)}</div>`
      + `<div class="px" style="margin-top:8px"><button class="btn w" data-a="openAdd" data-room="${r.id}" type="button">${icon('plus', 19, 2.2)}${esc(t('Add something here'))}</button></div>`
      + `<div class="px" style="margin-top:18px;display:flex;flex-direction:column;gap:10px">${list}</div>`,
  };
};

// ---------- one thing
views.thing = (p) => {
  const th = D.thingById(p[0]); if (!th) return { html: backBar('', '', 'home') + empty('search', t('Not found'), t('Someone may have removed it.'), btn(t('Back to home'), 'goHome')), nav: null };
  const trail = th.d.trail || [];
  const tr = trail.length ? `<div class="rail2">${trail.map((x, i) => `<div class="stop ${i === 0 ? 'on' : ''}"><i></i><div class="t2">${esc([D.roomName(D.roomById(x.room)), x.shelf ? D.shelfName(x.shelf) : ''].filter(Boolean).join(', '))}</div><div class="cp">${esc(t('{n}, {a}', { n: x.by === S.me.id ? t('You') : firstName(x.by), a: ago(x.at) }))}</div></div>`).join('')}</div>` : '';
  return {
    variant: 'bed', title: th.d.name, nav: null,
    html: backBar('', canDelete(th) ? gb('trash', 'askDelThing', { label: t('Delete'), d: { id: th.id } }) : '<span style="width:44px"></span>', 'home')
      + `<div class="px" style="margin-top:12px">${th.d.photo ? `<img class="photo" data-blob="${th.d.photo}" data-aud="${th.d.photoAud || th.aud}" alt="" style="border-radius:26px;box-shadow:var(--kh-shadow)">` : `<div class="kh-hero kh-hero-lav" style="margin:0;height:154px;display:flex;align-items:center;justify-content:center">${objSvg(D.objKey(th.d.name), 120, 92)}</div>`}</div>`
      + `<div class="gl card" style="margin:14px 22px 0;padding:16px"><div class="h1 s" style="font-size:24px">${esc(th.d.name)}</div><div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">${pill(icon('pin', 14, 2) + esc(D.whereIs(th) || t('No place yet')), 'ac')}${pill(icon(th.aud === 'me' ? 'lockc' : 'people', 13, 2) + esc(th.aud === 'me' ? t('Only you') : t('Family')), '')}${th.d.low ? pill(t('Running low'), 'mg') : ''}${th.d.expiry ? pill(esc(t('Expires {d}', { d: shortDate(Date.parse(th.d.expiry)) })), '') : ''}</div>${th.d.note ? `<div class="bd" style="margin-top:10px;color:var(--kh-ink2)">${esc(th.d.note)}</div>` : ''}</div>`
      + `<div class="px" style="margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn" data-a="openMove" data-id="${th.id}" type="button">${icon('swap', 18, 2)}${esc(t('Move it'))}</button><button class="btn g" data-a="openAdd" data-id="${th.id}" type="button">${icon('edit', 18, 2)}${esc(t('Edit'))}</button></div>`
      + `<div class="px" style="margin-top:10px"><button class="btn g w" data-a="toggleLow" data-id="${th.id}" type="button">${icon('bag', 18, 2)}${esc(th.d.low ? t('I got it, it is not low now') : t('Mark as running low'))}</button></div>`
      + `<div class="sec"><div class="t2">${esc(t('Who had it'))}</div></div><div class="px">${tr || `<div class="cp">${esc(t('Nobody has moved it yet.'))}</div>`}</div>`,
    mounted: (el) => { el.querySelectorAll('img[data-blob]').forEach(async (im) => { try { im.src = await blobUrl(im.dataset.blob, im.dataset.aud); } catch { im.replaceWith(Object.assign(document.createElement('div'), { className: 'cp', textContent: t('The photo could not be opened.') })); } }); },
  };
};

// ---------- add or edit
const blankAdd = (o) => ({ a_name: o.name || '', a_room: o.room || D.rooms()[0]?.id || '', a_shelf: o.shelf || '', a_note: o.note || '', a_aud: o.aud || 'home', a_expiry: o.expiry || '', a_low: !!o.low });
sheets.add = (sh) => {
  const rooms = D.rooms(), editing = sh.id && D.thingById(sh.id), name = F('a_name', ''), room = F('a_room');
  if (!rooms.length) return sheetFrame(`<div class="t1">${esc(t('Add a room first'))}</div><div class="sub">${esc(t('Things live in rooms. Add the first room, then come back.'))}</div><div style="margin-top:16px">${btn(t('Add a room'), 'openRooms', { cls: 'w' })}</div>`);
  const photo = S.ui.photo;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(editing ? t('Edit this thing') : t('Add a thing'))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    ${editing ? '' : `<div class="row" style="gap:8px;margin:14px 0 6px"><button class="btn s ac" data-a="sayIt" type="button">${icon('mic', 17, 2)}${esc(S.ui.listening ? t('Listening…') : t('Say it'))}</button><button class="btn s g" data-a="snapIt" type="button">${icon('cam', 17, 2)}${esc(t('Snap it'))}</button></div>`}
    ${field(t('What is it?'), input('a_name', { ph: t('Passport, house keys, BP tablets…'), enter: 'saveAdd' }))}
    <div class="grid2">${field(t('Room'), select('a_room', roomOpts(), room).replace('<select', '<select data-change="refresh"'))}${field(t('Where in the room'), select('a_shelf', shelfOpts(room), F('a_shelf')))}</div>
    ${field(t('A note (optional)'), input('a_note', { ph: t('Blue folder, behind the clothes') }))}
    ${field(t('Expires on (optional)'), `<input class="inp" id="f_a_expiry" data-f="a_expiry" type="date" value="${esc(F('a_expiry', ''))}">`)}
    <div class="fld"><span class="lbl">${esc(t('Who can see it'))}</span><div style="margin-top:6px">${seg('a_aud', [['home', t('Family')], ['me', t('Only me')]], 'home')}</div></div>
    ${photo ? `<div class="row" style="gap:12px;margin-top:14px"><img src="${photo.url}" alt="" style="width:64px;height:64px;border-radius:16px;object-fit:cover"><div class="cp" style="flex:1">${esc(t('Photo ready'))}</div><button class="btn s g" data-a="dropPhoto" type="button">${esc(t('Remove'))}</button></div>` : ''}
    <div style="margin-top:18px">${btn(editing ? t('Save changes') : t('Add it'), 'saveAdd', { cls: 'w', dis: !name.trim(), needs: 'a_name' })}</div>${editing ? '' : meter('things')}`);
};
Object.assign(A, {
  refresh: () => emit(),
  openAdd: (d) => {
    const th = d.id && D.thingById(d.id); S.ui.photo = null;
    resetF({ ...S.ui.f, ...(th ? blankAdd({ ...th.d, aud: th.aud }) : blankAdd({ room: d.room, name: d.q || '' })) });
    openSheet('add', { id: th?.id });
  },
  addNamed: (d) => { A.openAdd({ q: d.q || F('q', '') || F('askq', '') }); },
  sayIt: () => { if (S.ui.listening) { stopListen(); return; } listen((txt, fin) => { const p = D.parseSaid(txt); setF('a_name', p.name); if (p.room) setF('a_room', p.room); if (p.shelf) setF('a_shelf', p.shelf); emit(); }); },
  snapIt: async () => {
    const f = await pickFile('image/*', 'environment'); if (!f) return;
    try { const bytes = await shrinkImage(f); S.ui.photo = { bytes, url: URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) }; emit(); } catch (e) { toast(e.message); }
  },
  dropPhoto: () => { S.ui.photo = null; emit(); },
  saveAdd: async () => {
    const name = F('a_name', '').trim(); if (!name) return;
    const sh = S.ui.sheet || {}, old = sh.id && D.thingById(sh.id), room = D.roomById(F('a_room')) || D.rooms()[0], shelves = D.shelvesOf(room), shelf = shelves.includes(F('a_shelf')) ? F('a_shelf') : shelves[0];
    const aud = F('a_aud', old?.aud || 'home') === 'me' ? 'me' : 'home', id = old?.id || uid('t');
    const d = { ...(old?.d || {}), name, note: F('a_note', '').trim(), room: room.id, shelf, expiry: F('a_expiry', '') || null, trail: old?.d.trail || [] };
    if (!old || old.d.room !== room.id || old.d.shelf !== shelf) d.trail = [{ at: Date.now(), by: S.me.id, room: room.id, shelf }, ...d.trail].slice(0, 12);
    if (S.ui.photo) { const bid = await putBlob(S.ui.photo.bytes, aud); if (old?.d.photo) delBlob(old.d.photo); d.photo = bid; d.photoAud = aud; }
    stopListen(); closeSheet();
    await D.saveThing(id, d, aud);
    await syncExpiry(id, d, aud);
    S.ui.photo = null; S.ui.hl = id; toast(old ? t('Saved') : t('Added. It is now in {r}.', { r: D.roomName(room) })); if (!old) go('room/' + room.id);
  },
  thing: (d) => { go('thing/' + d.id); },
  askDelThing: (d) => openSheet('confirm', { title: t('Delete this thing?'), sub: t('It will be removed for everyone who can see it.'), act: 'delThing', id: d.id, label: t('Delete') }),
  delThing: async (d) => { const th = D.thingById(d.id); closeSheet(); if (th?.d.photo) delBlob(th.d.photo); await deleteRecord(d.id); await deleteRecord('exp_' + d.id).catch(() => {}); go('home', true); toast(t('Deleted')); },
  toggleLow: async (d) => { const th = D.thingById(d.id); await D.saveThing(th.id, { ...th.d, low: !th.d.low }, th.aud); toast(th.d.low ? t('Good') : t('The family will see it needs buying')); },
  openMove: (d) => { const th = D.thingById(d.id); resetF({ ...S.ui.f, m_room: th.d.room, m_shelf: th.d.shelf }); openSheet('move', { id: d.id }); },
  doMove: async () => {
    const th = D.thingById(S.ui.sheet.id), room = D.roomById(F('m_room')), shelves = D.shelvesOf(room), shelf = shelves.includes(F('m_shelf')) ? F('m_shelf') : shelves[0];
    closeSheet(); await D.moveThing(th, room.id, shelf); toast(t('Moved. The family can see where it is now.'));
  },
});
async function syncExpiry(id, d, aud) {
  const rid = 'exp_' + id;
  if (!d.expiry) { if (S.rec.get(rid)) await deleteRecord(rid).catch(() => {}); return; }
  const at = new Date(d.expiry + 'T09:00:00').getTime(); if (at < Date.now()) return;
  await D.sendReminder({ to: S.me.id, text: t('{x} expires today', { x: d.name }), tpl: 'own', at, id: rid });
}
sheets.move = () => {
  const th = D.thingById(S.ui.sheet.id), room = F('m_room');
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Move {x}', { x: th?.d.name || '' }))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    <div class="grid2" style="margin-top:6px">${field(t('Room'), select('m_room', roomOpts(), room).replace('<select', '<select data-change="refresh"'))}${field(t('Where in the room'), select('m_shelf', shelfOpts(room), F('m_shelf')))}</div>
    <div style="margin-top:18px">${btn(t('Save the new place'), 'doMove', { cls: 'w' })}</div>`);
};
sheets.confirm = (sh) => sheetFrame(`<div class="t1">${esc(sh.title)}</div><div class="sub">${esc(sh.sub || '')}</div><div class="row" style="gap:10px;margin-top:18px"><button class="btn warn" data-a="${sh.act}" data-id="${esc(sh.id || '')}" type="button" style="flex:1">${esc(sh.label || t('Yes'))}</button><button class="btn g" data-a="closeSheet" type="button" style="flex:1">${esc(t('Cancel'))}</button></div>`);
sheets.upsell = (sh) => sheetFrame(`<div class="ib" style="width:54px;height:54px;border-radius:18px;background:var(--mg-t);color:#8A5A10">${icon('spark', 24, 1.9)}</div><div class="t1" style="margin-top:14px">${esc(t('This is part of Plus'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(sh.msg || '')}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('Nothing you added is lost. You can keep using what you have.'))}</div><div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="goto" data-to="plans" type="button" style="flex:1">${esc(t('See Plus'))}</button><button class="btn g" data-a="closeSheet" type="button" style="flex:1">${esc(t('Not now'))}</button></div>`);

// ---------- rooms of the home
sheets.rooms = () => {
  const have = D.rooms(), haveKeys = new Set(have.map((r) => r.d.preset)), lim = S.info?.limits, can = lim?.customRooms;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Rooms'))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    <div style="margin-top:12px;display:flex;flex-direction:column;gap:8px">${have.map((r) => `<div class="thing gl"><span class="ib">${icon(D.presetByKey(r.d.preset)?.ic || 'home', 20, 1.9)}</span><span class="tt"><div class="t2">${esc(D.roomName(r))}</div><div class="cp">${esc(t('{n} things', { n: D.thingsIn(r.id).length }))}</div></span><button class="btn s g" data-a="roomSettings" data-id="${r.id}" type="button">${esc(t('Edit'))}</button></div>`).join('')}</div>
    <div class="lbl" style="margin:18px 4px 8px">${esc(t('Add a ready-made room'))}</div><div class="stripe">${D.PRESETS.filter((p) => !haveKeys.has(p.key)).map((p) => `<button class="chip" data-a="addPreset" data-k="${p.key}" type="button">${icon('plus', 14, 2.2)}${esc(t(p.name))}</button>`).join('') || `<span class="cp">${esc(t('All ready-made rooms are added.'))}</span>`}</div>
    <div class="lbl" style="margin:18px 4px 8px">${esc(t('Or make your own'))}${can ? '' : ` <span class="pill mg" style="height:22px">Plus</span>`}</div>
    ${input('r_name', { ph: t('Gym, Dadaji’s room, Terrace garden'), enter: 'addCustom' })}<div style="height:10px"></div>${input('r_shelves', { ph: t('Shelves, separated by commas (optional)'), enter: 'addCustom' })}
    <div style="margin-top:14px">${btn(t('Add this room'), 'addCustom', { cls: 'w g', dis: !F('r_name', '').trim(), needs: 'r_name' })}</div>${meter('rooms')}`);
};
Object.assign(A, {
  openRooms: () => { resetF({ ...S.ui.f, rm_name: '', rm_sh: '' }); openSheet('rooms'); },
  addPreset: async (d) => { await D.addPresetRoom(D.presetByKey(d.k)); toast(t('Added')); },
  addCustom: async () => { const n = F('r_name', '').trim(); if (!n) return; const sh = F('r_shelves', '').split(',').map((x) => x.trim()).filter(Boolean); await D.addCustomRoom(n, sh); setF('r_name', ''); setF('r_shelves', ''); toast(t('Added')); },
  roomSettings: (d) => { const r = D.roomById(d.id); resetF({ ...S.ui.f, rs_name: D.roomName(r), rs_shelves: D.shelvesOf(r).join(', ') }); openSheet('roomEdit', { id: d.id }); },
  saveRoom: async () => {
    const r = D.roomById(S.ui.sheet.id), name = F('rs_name', '').trim() || D.roomName(r), shelves = F('rs_shelves', '').split(',').map((x) => x.trim()).filter(Boolean);
    const things = D.thingsIn(r.id), lost = new Set(things.map((x) => x.d.shelf).filter((s) => s && !shelves.includes(s)));
    if (lost.size) { toast(t('Some things are on a shelf you removed. Move them first, or keep that shelf.')); return; }
    closeSheet(); await putRecord('room', r.id, { ...r.d, name, shelves: shelves.length ? shelves : r.d.shelves }, { aud: r.aud, meta: r.meta }); toast(t('Saved'));
  },
  askDelRoom: (d) => { const n = D.thingsIn(d.id).length; if (n) { toast(t('Move or delete the {n} things in this room first.', { n })); return; } openSheet('confirm', { title: t('Delete this room?'), sub: t('The room goes away for everyone.'), act: 'delRoom', id: d.id, label: t('Delete') }); },
  delRoom: async (d) => { closeSheet(); await deleteRecord(d.id); go('home', true); toast(t('Deleted')); },
});
sheets.roomEdit = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Room settings'))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>${field(t('Name'), input('rs_name'))}${field(t('Shelves, separated by commas'), textarea('rs_shelves', { rows: 3 }))}<div class="row" style="gap:10px;margin-top:18px"><button class="btn" data-a="saveRoom" type="button" style="flex:1">${esc(t('Save'))}</button><button class="btn g" data-a="askDelRoom" data-id="${S.ui.sheet.id}" type="button" style="flex:1">${icon('trash', 17, 2)}${esc(t('Delete'))}</button></div>`);
