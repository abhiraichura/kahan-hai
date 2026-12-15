// Quick Reminders: Standalone reminders with custom SVG icons, Date/Time/Repeat, Family Initiative & fixed Done/Undo.
import { S, emit, toast, undoToast, firstName } from '../state.js';
import { A, views, sheets, F, resetF, btn, icon, openSheet, closeSheet, backBar, field, input, select, seg, toggle, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clock } from '../util.js';
import { progressHeroCard } from '../art/orbital.js';
import { svgIcon } from '../art/loci_icons.js';
import * as C from '../care.js';

views.misc = () => {
  const flt = F('ms_flt', 'active');
  const today = C.todayStr();
  const all = C.miscList();
  const active = all.filter((x) => !C.isMiscDoneToday(x, today));
  const done = all.filter((x) => C.isMiscDoneToday(x, today));
  const shown = flt === 'done' ? done : flt === 'pinned' ? active.filter((x) => x.pinned) : flt === 'family' ? active.filter((x) => x.notify === 'family') : active;

  const hero = all.length ? progressHeroCard({
    eyebrow: t('Quick reminders'),
    title: active.length ? t('{n} active reminders', { n: active.length }) : t('All quick reminders done'),
    subtitle: t('{p} pinned to Home · {d} completed', { p: active.filter((x) => x.pinned).length, d: done.length }),
    pct: Math.round((done.length / Math.max(1, all.length)) * 100),
    badge: `${done.length}/${all.length}`,
  }) : '';

  const filterBar = `<div class="px scroll-x" style="margin-top:12px">${[
    ['active', `${t('Active')} (${active.length})`],
    ['pinned', t('Pinned')],
    ['family', t('Family')],
    ['done', `${t('Done')} (${done.length})`],
  ].map(([k, l]) => `<button type="button" class="chip ${flt === k ? 'on' : ''}" data-a="pick" data-k="ms_flt" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

  const row = (m) => {
    const isDone = C.isMiscDoneToday(m, today);
    const claimedMe = m.claimedBy && m.claimedBy === S.me?.id;
    const claimedTxt = m.claimedBy ? (claimedMe ? t('You are handling this') : t('{n} {l}', { n: firstName(m.claimedBy), l: m.claimedLabel || t('is handling this') })) : '';
    const meta = [
      isDone && m.repeat && m.repeat !== 'once' && m.date ? `${t('Next')}: ${C.relDate(m.date)}` : (m.date ? C.relDate(m.date) : ''),
      m.time || '',
      m.repeat && m.repeat !== 'once' ? C.remindLabel(m) : '',
      m.assignedTo ? t('For {n}', { n: firstName(m.assignedTo) }) : '',
      m.notify === 'family' ? t('Family') : t('Only you'),
    ].filter(Boolean).join(' · ');
    const doneMeta = isDone
      ? (m.doneAt
          ? (m.doneBy && m.doneBy !== S.me?.id ? t('Completed by {n} · {t}', { n: firstName(m.doneBy), t: clock(m.doneAt) }) : t('Completed · {t}', { t: clock(m.doneAt) }))
          : t('Completed today'))
      : '';
    return `<div class="gl card s" style="padding:13px 15px;${isDone ? 'opacity:.72' : ''}">
      <div class="row2" style="align-items:flex-start;gap:10px">
        <button type="button" class="tick ${isDone ? 'on' : ''}" data-a="msToggle" data-id="${m.id}" aria-label="${esc(t('Complete'))}" style="margin-top:2px">${svgIcon('check', 14, 2.7)}</button>
        <button type="button" data-a="msEdit" data-id="${m.id}" style="flex:1;text-align:left;min-width:0;background:none;border:0;padding:0;cursor:pointer">
          <div class="t2" style="display:flex;align-items:center;gap:6px;${isDone ? 'text-decoration:line-through' : ''}"><span style="color:#FF5A1F">${svgIcon(m.iconName || 'misc', 15, 2.1)}</span><span>${esc(m.title)}</span></div>
          ${meta ? `<div class="cp" style="margin-top:2px;font-size:12px">${esc(meta)}</div>` : ''}
          ${claimedTxt && !isDone ? `<div class="cp" style="margin-top:3px;color:#FF5A1F !important;font-weight:700;font-size:12px">${esc(claimedTxt)}</div>` : ''}
          ${m.note ? `<div class="cp" style="margin-top:3px;font-size:12px">${esc(m.note)}</div>` : ''}
          ${doneMeta ? `<div class="cp" style="margin-top:4px;color:#FF5A1F !important;font-weight:800;font-size:12px">${esc(doneMeta)}</div>` : ''}
        </button>
        <div class="row" style="gap:5px">
          ${!isDone && m.notify === 'family' ? `<button class="btn s ${claimedMe ? 'ac' : 'g'}" data-a="takeInit" data-id="${m.id}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(claimedMe ? t('Handling') : t('I’ll handle'))}</button>` : ''}
          ${isDone ? `<button class="btn s g" data-a="msUndo" data-id="${m.id}" type="button" style="padding:0 10px;height:30px;font-size:12px">${esc(t('Undo'))}</button>` : ''}
          <button class="gb" data-a="msDel" data-id="${m.id}" aria-label="${esc(t('Delete'))}" type="button" style="width:32px;height:32px">${svgIcon('trash', 15, 2)}</button>
        </div>
      </div>
    </div>`;
  };

  const listHtml = shown.length
    ? `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${shown.map(row).join('')}</div>`
    : `<div class="px" style="margin-top:18px">${empty('bell', flt === 'done' ? t('No completed reminders yet') : t('No quick reminders'), t('Add anything outside fixed modules — call plumber, water plants, dry cleaning, returns.'), btn(t('Add quick reminder'), 'msAdd', { cls: 'ac' }))}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Quick reminders'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="msAdd" type="button">${svgIcon('plus', 15, 2.3)} ${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Quick reminders'))}</div><div class="cp">${esc(t('Standalone, flexible & pinnable'))}</div></div>`
      + hero + filterBar + listHtml,
  };
};

sheets.msForm = (sh) => {
  const ed = sh.id && C.miscById(sh.id);
  const icn = F('msf_ic', 'misc'), rep = F('msf_rep', 'once');
  const repOpts = [...Object.entries(C.REMIND_EVERY).map(([k, v]) => [k, t(v)]), ['interval', t('Custom every N minutes')]];
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit reminder') : t('New quick reminder'))}</div><button class="gb gl" data-a="closeSheet" type="button">${svgIcon('x', 20, 2)}</button></div>
    ${field(t('What do you want to remember?'), input('msf_title', { ph: t('Water plants, Call plumber, Dry cleaning…'), enter: 'msSave' }))}
    <div class="fld"><span class="lbl">${esc(t('Icon'))}</span><div class="stripe" style="margin-top:6px">${C.MISC_ICONS.map((k) => `<button type="button" class="chip ${icn === k ? 'on' : ''}" data-a="pick" data-k="msf_ic" data-v="${k}" style="width:38px;height:36px;padding:0;display:inline-flex;align-items:center;justify-content:center">${svgIcon(k, 17, 2)}</button>`).join('')}</div></div>
    <div class="grid2">${field(t('Date'), `<input class="inp" id="f_msf_date" data-f="msf_date" type="date" value="${esc(F('msf_date', C.todayStr()))}">`)}${field(t('Time (optional)'), `<input class="inp" id="f_msf_time" data-f="msf_time" type="time" value="${esc(F('msf_time', ''))}">`)}</div>
    ${field(t('Repeat'), select('msf_rep', repOpts, 'once').replace('<select', '<select data-change="refresh"'))}
    ${rep === 'interval' ? field(t('Repeat every (minutes)'), input('msf_every', { type: 'number', inputmode: 'numeric', ph: '30', def: '30' })) : ''}
    <div class="fld"><span class="lbl">${esc(t('Who sees & gets notified?'))}</span><div style="margin-top:6px">${seg('msf_not', [['me', t('Only me')], ['family', t('All family')]], 'family')}</div></div>
    <div class="row2 gl card s" style="margin-top:12px;padding:11px 14px"><div><div class="t2" style="font-size:14.5px">${esc(t('Pin to Home screen'))}</div><div class="cp" style="font-size:12px">${esc(t('Shows in your Home Pinned & Active cards'))}</div></div>${toggle('msf_pin', F('msf_pin', true))}</div>
    ${field(t('Note (optional)'), input('msf_note', { ph: t('Extra details…') }))}
    <div class="row" style="gap:10px;margin-top:16px"><button class="btn ac" data-a="msSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="msDelSheet" data-id="${ed.id}" type="button">${svgIcon('trash', 17, 2)}</button>` : ''}</div>`);
};

Object.assign(A, {
  msAdd: () => {
    resetF({ ...S.ui.f, msf_title: '', msf_ic: 'misc', msf_date: C.todayStr(), msf_time: '', msf_rep: 'once', msf_every: '30', msf_not: 'family', msf_pin: true, msf_note: '' });
    openSheet('msForm');
  },
  msEdit: (d) => {
    const m = C.miscById(d.id); if (!m) return;
    resetF({ ...S.ui.f, msf_title: m.title, msf_ic: m.iconName || 'misc', msf_date: m.date || '', msf_time: m.time || '', msf_rep: m.repeat || 'once', msf_every: String(m.every || 30), msf_not: m.notify || 'me', msf_pin: !!m.pinned, msf_note: m.note || '' });
    openSheet('msForm', { id: m.id });
  },
  msSave: async () => {
    const title = F('msf_title', '').trim();
    if (!title) { toast(t('Enter a reminder')); return; }
    const id = S.ui.sheet?.id || null;
    closeSheet();
    await C.saveMisc(id, {
      title,
      iconName: F('msf_ic', 'misc'),
      date: F('msf_date', ''),
      time: F('msf_time', ''),
      repeat: F('msf_rep', 'once'),
      every: +F('msf_every', 30),
      notify: F('msf_not', 'family'),
      pinned: !!F('msf_pin', false),
      note: F('msf_note', ''),
    });
    toast(t('Quick reminder saved'));
  },
  msToggle: async (d) => {
    const m = C.miscById(d.id);
    if (!m) return;
    const wasDone = C.isMiscDoneToday(m);
    await C.completeMisc(d.id);
    if (!wasDone) undoToast(t('Marked done'), () => C.undoMisc(d.id));
    else toast(t('Restored to active'));
  },
  msUndo: async (d) => { if (await C.undoMisc(d.id)) toast(t('Reverted')); },
  msDel: async (d) => {
    const snap = C.miscById(d.id);
    await C.deleteMisc(d.id);
    if (snap) undoToast(t('Deleted'), () => C.saveMisc(snap.id, snap));
    else toast(t('Deleted'));
  },
  msDelSheet: async (d) => { closeSheet(); await A.msDel(d); },
});
