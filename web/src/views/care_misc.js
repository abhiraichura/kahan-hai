// Miscellaneous Reminders: quick standalone reminders unrelated to meds, bills, or errands.
// Supports custom emoji, color tint, repeat intervals, Only me / All family, Pin to Home, and Undo.
import { S, emit, toast, undoToast, firstName } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, chips, toggle, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clock } from '../util.js';
import { progressHeroCard } from '../art/orbital.js';
import * as C from '../care.js';

const TONE_HEX = {
  rose:  ['#C44536', 'rgba(252,228,223,.65)', 'rgba(196,69,54,.14)'],
  amber: ['#A86410', 'rgba(251,240,217,.68)', 'rgba(168,100,16,.14)'],
  green: ['#166B58', 'rgba(220,243,238,.65)', 'rgba(22,107,88,.14)'],
  teal:  ['#166B58', 'rgba(220,243,238,.65)', 'rgba(22,107,88,.14)'],
  lav:   ['#5A52F2', 'rgba(236,235,255,.70)', 'rgba(90,82,242,.14)'],
  sky:   ['#5A52F2', 'rgba(236,235,255,.70)', 'rgba(90,82,242,.14)'],
};

views.misc = () => {
  const flt = F('ms_flt', 'active');
  const all = C.miscList();
  const active = all.filter((x) => !x.done);
  const done = all.filter((x) => x.done);
  const shown = flt === 'done' ? done : flt === 'pinned' ? active.filter((x) => x.pinned) : flt === 'family' ? active.filter((x) => x.notify === 'family') : active;

  const hero = all.length ? progressHeroCard({
    eyebrow: t('Quick reminders'),
    title: active.length ? t('{n} active reminders', { n: active.length }) : t('All quick reminders done!'),
    subtitle: t('{p} pinned to Home · {d} completed', { p: active.filter((x) => x.pinned).length, d: done.length }),
    pct: Math.round((done.length / Math.max(1, all.length)) * 100),
    badge: `${done.length}/${all.length}`,
    tone: active.length ? 'lav' : 'green',
  }) : '';

  const filterBar = `<div class="px scroll-x" style="margin-top:12px">${[
    ['active', `${t('Active')} (${active.length})`],
    ['pinned', t('Pinned')],
    ['family', t('Family')],
    ['done', `${t('Done')} (${done.length})`],
  ].map(([k, l]) => `<button type="button" class="chip ${flt === k ? 'on' : ''}" data-a="pick" data-k="ms_flt" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

  const row = (m) => {
    const tc = TONE_HEX[m.tone] || TONE_HEX.lav;
    const meta = [
      m.date ? C.relDate(m.date) : '',
      m.time || '',
      m.repeat && m.repeat !== 'once' ? C.remindLabel(m) : '',
      m.assignedTo ? t('For {n}', { n: firstName(m.assignedTo) }) : '',
      m.notify === 'family' ? t('Family') : t('Only you'),
      m.pinned ? t('Pinned') : '',
    ].filter(Boolean).join(' · ');
    const doneMeta = m.done && m.doneAt
      ? (m.doneBy && m.doneBy !== S.me?.id ? t('Done by {n} · {t}', { n: firstName(m.doneBy), t: clock(m.doneAt) }) : t('Done {t}', { t: clock(m.doneAt) }))
      : '';
    return `<div class="gl card s" style="padding:13px 15px;${m.done ? 'opacity:.68' : `background:radial-gradient(95% 95% at 0% 0%,${tc[1]} 0%,rgba(255,255,255,0) 60%),linear-gradient(180deg,rgba(255,255,255,.94),rgba(255,255,255,.78)) !important;box-shadow:var(--kh-shadow),inset 0 1px 0 #fff,inset 0 0 0 1px ${tc[2]} !important`}">
      <div class="row2" style="align-items:flex-start;gap:10px">
        <button type="button" class="tick ${m.done ? 'on' : ''}" data-a="msToggle" data-id="${m.id}" aria-label="${esc(t('Complete'))}" style="margin-top:2px">${icon('check', 14, 2.7)}</button>
        <button type="button" data-a="msEdit" data-id="${m.id}" style="flex:1;text-align:left;min-width:0">
          <div class="t2" style="font-size:15px;${m.done ? 'text-decoration:line-through' : ''}">${esc(m.emoji || '🔔')} ${esc(m.title)}</div>
          ${meta ? `<div class="cp" style="margin-top:2px;font-size:12px">${esc(meta)}</div>` : ''}
          ${m.note ? `<div class="cp" style="margin-top:3px;font-size:12px">${esc(m.note)}</div>` : ''}
          ${doneMeta ? `<div class="cp" style="margin-top:4px;color:#166B58;font-weight:700;font-size:11.5px">${esc(doneMeta)}</div>` : ''}
        </button>
        <div class="row" style="gap:5px">
          ${(m.done || m.prevDate) ? `<button class="btn s g" data-a="msUndo" data-id="${m.id}" type="button" style="padding:0 10px;height:30px;font-size:12px">${esc(t('Undo'))}</button>` : ''}
          <button class="gb" data-a="msDel" data-id="${m.id}" aria-label="${esc(t('Delete'))}" type="button" style="width:32px;height:32px">${icon('trash', 15, 2)}</button>
        </div>
      </div>
    </div>`;
  };

  const listHtml = shown.length
    ? `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${shown.map(row).join('')}</div>`
    : `<div class="px" style="margin-top:18px">${empty('bell', flt === 'done' ? t('No completed reminders yet') : t('No miscellaneous reminders'), t('Add anything unrelated to meds or bills — call plumber, water plants, pick up dry cleaning, library return…'), btn(t('Add quick reminder'), 'msAdd', { cls: 'ac' }))}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Quick reminders'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="msAdd" type="button">${icon('plus', 15, 2.3)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Quick reminders'))}</div><div class="cp">${esc(t('Anything else in life — standalone, flexible & pinnable'))}</div></div>`
      + hero + filterBar + listHtml,
  };
};

sheets.msForm = (sh) => {
  const ed = sh.id && C.miscById(sh.id);
  const emoji = F('msf_em', '🔔'), tone = F('msf_tone', 'lav'), rep = F('msf_rep', 'once');
  const repOpts = [...Object.entries(C.REMIND_EVERY).map(([k, v]) => [k, t(v)]), ['interval', t('Custom every N minutes')]];
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit reminder') : t('New quick reminder'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('What do you want to remember?'), input('msf_title', { ph: t('Water balcony plants, Call plumber, Dry cleaning…'), enter: 'msSave' }))}
    <div class="fld"><span class="lbl">${esc(t('Icon'))}</span><div class="stripe" style="margin-top:6px">${C.MISC_EMOJIS.map((em) => `<button type="button" class="chip ${emoji === em ? 'on' : ''}" data-a="pick" data-k="msf_em" data-v="${esc(em)}" style="padding:0 11px;font-size:16px">${em}</button>`).join('')}</div></div>
    <div class="fld"><span class="lbl">${esc(t('Color aura'))}</span><div class="stripe" style="margin-top:6px">${C.MISC_TONES.map(([k, l]) => `<button type="button" class="chip ${tone === k ? 'on' : ''}" data-a="pick" data-k="msf_tone" data-v="${k}">${esc(t(l))}</button>`).join('')}</div></div>
    <div class="grid2">${field(t('Date (optional)'), `<input class="inp" id="f_msf_date" data-f="msf_date" type="date" value="${esc(F('msf_date', ''))}">`)}${field(t('Time (optional)'), `<input class="inp" id="f_msf_time" data-f="msf_time" type="time" value="${esc(F('msf_time', ''))}">`)}</div>
    ${field(t('Repeat'), select('msf_rep', repOpts, 'once').replace('<select', '<select data-change="refresh"'))}
    ${rep === 'interval' ? field(t('Repeat every (minutes)'), input('msf_every', { type: 'number', inputmode: 'numeric', ph: '30', def: '30' })) : ''}
    <div class="fld"><span class="lbl">${esc(t('Who sees & gets notified?'))}</span><div style="margin-top:6px">${seg('msf_not', [['me', t('Only me')], ['family', t('All family')]], 'me')}</div></div>
    <div class="row2 gl card s" style="margin-top:12px;padding:11px 14px"><div><div class="t2" style="font-size:14.5px">${esc(t('Pin to Home screen'))}</div><div class="cp" style="font-size:12px">${esc(t('Shows in your floating Home reminder deck right away'))}</div></div>${toggle('msf_pin', F('msf_pin', true))}</div>
    ${field(t('Note (optional)'), input('msf_note', { ph: t('Extra details…') }))}
    <div class="row" style="gap:10px;margin-top:16px"><button class="btn ac" data-a="msSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="msDelSheet" data-id="${ed.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};

Object.assign(A, {
  msAdd: () => {
    resetF({ ...S.ui.f, msf_title: '', msf_em: '🔔', msf_tone: 'lav', msf_date: C.todayStr(), msf_time: '', msf_rep: 'once', msf_every: '30', msf_not: 'me', msf_pin: true, msf_note: '' });
    openSheet('msForm');
  },
  msEdit: (d) => {
    const m = C.miscById(d.id); if (!m) return;
    resetF({ ...S.ui.f, msf_title: m.title, msf_em: m.emoji || '🔔', msf_tone: m.tone || 'lav', msf_date: m.date || '', msf_time: m.time || '', msf_rep: m.repeat || 'once', msf_every: String(m.every || 30), msf_not: m.notify || 'me', msf_pin: !!m.pinned, msf_note: m.note || '' });
    openSheet('msForm', { id: m.id });
  },
  msSave: async () => {
    const title = F('msf_title', '').trim();
    if (!title) { toast(t('Enter a reminder')); return; }
    const id = S.ui.sheet?.id || null;
    closeSheet();
    await C.saveMisc(id, {
      title,
      emoji: F('msf_em', '🔔'),
      tone: F('msf_tone', 'lav'),
      date: F('msf_date', ''),
      time: F('msf_time', ''),
      repeat: F('msf_rep', 'once'),
      every: +F('msf_every', 30),
      notify: F('msf_not', 'me'),
      pinned: !!F('msf_pin', false),
      note: F('msf_note', ''),
    });
    toast(t('Quick reminder saved'));
  },
  msToggle: async (d) => {
    const wasDone = C.miscById(d.id)?.done;
    await C.completeMisc(d.id);
    if (!wasDone) undoToast(t('Marked done'), () => C.undoMisc(d.id));
    else toast(t('Restored'));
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
