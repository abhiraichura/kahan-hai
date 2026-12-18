// Family places: home, work, school or anywhere else. The family gets a note when you arrive or leave.
// Also the two safety buttons: "I'm safe" and "I need help".
import { S, emit, toast } from '../state.js';
import { A, sheets, F, setF, resetF, btn, icon, openSheet, closeSheet, sheetFrame, field, input, select, chips } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { setMapCenter } from '../art/map.js';
import * as L from '../loc.js';

const KINDS = () => [['home', t('Home'), 'home'], ['work', t('Work'), 'bag'], ['school', t('School'), 'book'], ['other', t('Other'), 'pin']];
const KIND_IC = { home: 'home', work: 'bag', school: 'book', other: 'pin' };
const ALERTS = () => ({ both: t('Arrive and leave'), arrive: t('Arrive only'), leave: t('Leave only'), off: t('Off') });
const NEXT = { both: 'arrive', arrive: 'leave', leave: 'off', off: 'both' };
const alertOf = (pl) => pl.d.alert || (pl.d.kind === 'home' ? 'both' : 'off');

// the two big buttons under the map
export function safetyCard() {
  return `<div class="px" style="margin-top:12px"><div class="row" style="gap:10px">
    <button type="button" class="btn s g" data-a="checkIn" style="flex:1">${icon('check', 16, 2.3)}${esc(t('I’m safe'))}</button>
    <button type="button" class="btn s" data-a="goto" data-to="emergency" style="flex:1;background:var(--kh-ac-grad);color:#fff;box-shadow:0 8px 20px rgba(255,90,31,.28)">${icon('alert', 16, 2.2)}${esc(t('I need help'))}</button>
  </div></div>`;
}

export function placesSection() {
  const pl = L.savedPlaces(), sharing = !!S.prefs.share;
  const rows = pl.map((x) => {
    const k = x.d.kind || 'other', a = alertOf(x), r = x.d.r || (k === 'home' ? 200 : 150);
    return `<div class="gl card s">
      <button type="button" data-a="plFocus" data-id="${x.id}" style="display:flex;align-items:center;gap:11px;text-align:left;width:100%">
        <span class="ib" style="width:40px;height:40px;border-radius:13px;flex:none">${icon(KIND_IC[k] || 'pin', 19, 1.9)}</span>
        <span style="min-width:0;flex:1"><span class="t2" style="display:block">${esc(x.d.name || t('Place'))}</span><span class="cp">${esc(t('{r} m around', { r }))}</span></span>
      </button>
      <div class="row2" style="margin-top:10px;gap:8px">
        <button type="button" class="chip ${a === 'off' ? '' : 'on'}" data-a="plAlert" data-id="${x.id}" style="height:34px;padding:0 12px;font-size:13px">${icon('bell', 14, 2)}${esc(ALERTS()[a])}</button>
        <button type="button" class="chip" data-a="plEdit" data-id="${x.id}" style="height:34px;padding:0 12px;font-size:13px">${icon('edit', 14, 2)}${esc(t('Edit'))}</button>
      </div>
    </div>`;
  }).join('');
  const lim = S.info?.limits?.places, left = lim == null ? null : Math.max(0, lim - pl.length);
  return `<div class="sec"><div class="t2">${esc(t('Family places'))}</div><button class="link cp" data-a="plAdd" type="button">${esc(t('Add place'))}</button></div>
    <div class="px" style="display:flex;flex-direction:column;gap:8px">
      ${rows || `<div class="gl card s"><div class="cp">${esc(t('Save Home, School or Work and the family gets a note when you arrive or leave.'))}</div></div>`}
      ${pl.length && !sharing ? `<div class="cp" style="padding:0 6px">${esc(t('Arrive and leave notes are sent only while your location sharing is on.'))}</div>` : ''}
      ${left != null ? `<div class="cp" style="padding:0 6px">${esc(left > 0 ? t('Free plan: {n} more place(s). Plus has no limit.', { n: left }) : t('Free plan holds {n} places. Plus has no limit.', { n: lim }))}</div>` : ''}
    </div>`;
}

let q_t;
sheets.placeAdd = (sh) => {
  const results = S.ui.plResults || [], has = F('pl_lat') !== '' && F('pl_lng') !== '';
  return sheetFrame(`<div class="row2"><div class="t1">${esc(sh.id ? t('Edit place') : t('Add a place'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="fld"><span class="lbl">${esc(t('What kind of place?'))}</span>${chips('pl_kind', KINDS(), 'other')}</div>
    ${field(t('Name'), input('pl_name', { ph: t('Home, School, Dadi’s house…'), enter: 'plSave' }))}
    <div class="fld"><span class="lbl">${esc(t('Where is it?'))}</span>
      <div class="row" style="gap:8px;margin-top:6px">
        <input class="inp" id="f_pl_q" data-f="pl_q" data-live="plSearch" value="${esc(F('pl_q', ''))}" placeholder="${esc(t('Search a school, shop or road'))}" style="flex:1">
        <button class="btn s g" data-a="plHere" type="button">${icon('pin', 15, 2)}${esc(t('Here'))}</button>
      </div>
      ${results.length ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">${results.map((r, i) => `<button type="button" class="thing gl" data-a="plPick" data-i="${i}" style="padding:9px 12px"><span class="ib amber" style="width:32px;height:32px;border-radius:10px">${icon('pin', 16, 2)}</span><span style="min-width:0;text-align:left"><span class="t2" style="display:block;font-size:15px">${esc(r.name)}</span><span class="cp">${esc(r.area || '')}</span></span></button>`).join('')}</div>` : ''}
      ${has ? `<div class="cp" style="margin-top:6px;color:#1D6A56;font-weight:600">✓ ${esc(F('pl_area') || t('Spot chosen'))}</div>` : ''}
    </div>
    <div class="grid2">
      ${field(t('How close counts?'), select('pl_r', [['100', '100 m'], ['150', '150 m'], ['200', '200 m'], ['300', '300 m'], ['500', '500 m']], '150'))}
      ${field(t('Tell the family'), select('pl_alert', Object.entries(ALERTS()), 'arrive'))}
    </div>
    <div style="margin-top:16px">${btn(t('Save place'), 'plSave', { cls: 'w ac' })}</div>
    ${sh.id ? `<div style="margin-top:8px">${btn(t('Remove this place'), 'plDel', { cls: 'w g', d: { id: sh.id } })}</div>` : ''}`);
};

Object.assign(A, {
  checkIn: async () => { await L.sendCheckIn(); toast(t('Your family can see you are safe.')); },
  plAdd: () => { S.ui.plResults = []; resetF({ fam_tab: 'map', pl_kind: L.homePlace() ? 'other' : 'home', pl_name: '', pl_q: '', pl_lat: '', pl_lng: '', pl_area: '', pl_r: '150', pl_alert: 'arrive' }); openSheet('placeAdd'); },
  plEdit: (d) => {
    const x = L.savedPlaces().find((p) => p.id === d.id); if (!x) return;
    S.ui.plResults = [];
    resetF({ fam_tab: 'map', pl_kind: x.d.kind || 'other', pl_name: x.d.name || '', pl_q: '', pl_lat: String(x.d.lat), pl_lng: String(x.d.lng), pl_area: t('Current spot kept'), pl_r: String(x.d.r || 150), pl_alert: alertOf(x) });
    openSheet('placeAdd', { id: x.id });
  },
  plAlert: async (d) => { const x = L.savedPlaces().find((p) => p.id === d.id); if (x) await L.setPlaceAlert(d.id, NEXT[alertOf(x)]); },
  plFocus: (d) => { const x = L.savedPlaces().find((p) => p.id === d.id); if (x) { setF('fam_tab', 'map'); setMapCenter(x.d.lat, x.d.lng, 17); emit(); } },
  plSearch: () => {
    clearTimeout(q_t);
    const q = F('pl_q', '').trim();
    if (q.length < 2) { S.ui.plResults = []; emit(); return; }
    q_t = setTimeout(async () => { S.ui.plResults = await L.searchPlaces(q); emit(); }, 450);
  },
  plPick: (d) => {
    const it = (S.ui.plResults || [])[+d.i]; if (!it) return;
    setF('pl_lat', String(it.lat)); setF('pl_lng', String(it.lng)); setF('pl_area', [it.name, it.area].filter(Boolean).join(', ')); setF('pl_q', it.name);
    if (!F('pl_name', '').trim()) setF('pl_name', it.name);
    S.ui.plResults = []; emit();
  },
  plHere: async () => {
    toast(t('Finding your spot…'), 1500);
    try {
      const { lat, lng } = await L.whereAmI(), geo = await L.reverseGeocode(lat, lng);
      setF('pl_lat', String(lat)); setF('pl_lng', String(lng)); setF('pl_area', geo?.place || t('Where you are now'));
      S.ui.plResults = []; emit();
    } catch (e) { toast(e.message); }
  },
  plSave: async () => {
    const lat = F('pl_lat', ''), lng = F('pl_lng', '');
    if (lat === '' || lng === '') { toast(t('Search for the place, or tap Here when you are there.')); return; }
    const kind = F('pl_kind', 'other'), id = S.ui.sheet?.id;
    await L.addPlace({ id, name: F('pl_name', ''), kind, lat: +lat, lng: +lng, r: +F('pl_r', 150), alert: F('pl_alert', 'arrive') });
    closeSheet(); toast(t('Place saved'));
  },
  plDel: async (d) => { closeSheet(); await L.removePlace(d.id); toast(t('Place removed')); },
});
