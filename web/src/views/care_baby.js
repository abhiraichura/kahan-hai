// Maternity & Baby Care: Switch smoothly between Pregnancy (week progress, kicks, hospital bag, scans)
// and Baby Care (one-tap feeds/diapers/sleep, Indian IAP vaccine schedule, growth & milestones).
import { S, emit, toast, undoToast, firstName } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clock, ago } from '../util.js';
import { progressHeroCard } from '../art/orbital.js';
import { svgIcon } from '../art/loci_icons.js';
import * as C from '../care.js';

const LOG_META = {
  feed_l: ['', 'Breast (Left)', 'rose'],
  feed_r: ['', 'Breast (Right)', 'rose'],
  bottle: ['', 'Bottle / Formula', 'amber'],
  solid:  ['', 'Solid food', 'green'],
  wet:    ['', 'Wet diaper', 'sky'],
  dirty:  ['', 'Dirty diaper', 'amber'],
  sleep:  ['', 'Nap / Sleep', 'lav'],
};

views.baby = () => {
  const prof = C.babyProfileDoc();
  const mode = F('bb_mode', prof.mode || 'maternity');
  const sub = F('bb_sub', 'today');

  let body = '';

  if (mode === 'maternity') {
    const prog = C.pregnancyProgress(prof.edd);
    const kicks = C.babyKickDoc().kicks || [];
    const lastKick = kicks[kicks.length - 1];
    const bag = prof.bag || C.DEFAULT_BAG;
    const bagDone = bag.filter((x) => x.done).length;
    const visits = C.babyMilestones().filter((m) => m.kind === 'visit');

    const hero = prog
      ? progressHeroCard({
          eyebrow: `${t('Trimester')} ${prog.trimester} · ${t('Size of a {s}', { s: prog.size })}`,
          title: t('Week {w}, Day {d}', { w: prog.week, d: prog.day }),
          subtitle: prog.daysLeft >= 0 ? t('{n} days to due date ({d})', { n: prog.daysLeft, d: C.fmtDate(prof.edd) }) : t('Due date reached · wishing a joyful delivery!'),
          pct: prog.pct,
          badge: `${prog.pct}%`,
          tone: 'rose',
          footerHtml: prof.doctor || prof.doctorPhone
            ? `<div class="row2" style="margin-top:10px"><span class="cp">${esc([prof.doctor, prof.doctorPhone].filter(Boolean).join(' · '))}</span>${prof.doctorPhone ? `<a class="btn s g" href="tel:${esc(prof.doctorPhone)}" style="height:28px;padding:0 10px;font-size:12px">${esc(t('Call'))}</a>` : ''}</div>`
            : '',
        })
      : `<div class="kh-hero kh-hero-rose"><div class="row2"><div><div class="t2">${esc(t('Set expected due date'))}</div><div class="cp" style="margin-top:2px">${esc(t('Track pregnancy week, baby size, daily kicks & hospital bag.'))}</div></div><button class="btn s ac" data-a="bbSetupOpen" type="button">${esc(t('Setup'))}</button></div></div>`;

    const kickCard = `<div class="gl card s" style="margin:12px 22px 0;padding:14px 16px">
      <div class="row2">
        <div>
          <div class="lbl">${esc(t('Daily kick counter'))}</div>
          <div class="t1" style="font-size:22px;margin-top:2px">${kicks.length} ${esc(t('kicks today'))}</div>
          <div class="cp" style="margin-top:1px">${esc(lastKick ? t('Last kick {a}', { a: ago(lastKick.at) }) : t('Tap whenever you feel baby move'))}</div>
        </div>
        <div class="row" style="gap:6px">
          ${kicks.length ? `<button class="btn s g" data-a="bbKickUndo" type="button" style="padding:0 11px">${esc(t('Undo'))}</button>` : ''}
          <button class="btn s ac" data-a="bbKick" type="button" style="padding:0 15px">+1</button>
        </div>
      </div>
    </div>`;

    const visitsSec = `<div class="sec"><div class="t2">${esc(t('Scans & OB-GYN visits'))}</div><button class="btn s g" data-a="bbMileAdd" data-k="visit" type="button">${icon('plus', 14, 2.2)}${esc(t('Visit'))}</button></div>
      <div class="px" style="display:flex;flex-direction:column;gap:8px">${visits.length ? visits.map((v) => `<div class="gl card s row2"><div style="min-width:0;flex:1"><div class="t2">${esc(v.title)}</div><div class="cp">${esc([C.fmtDate(v.date), v.weight ? `${v.weight} kg` : '', v.note].filter(Boolean).join(' · '))}</div></div><button class="gb" data-a="bbMileDel" data-id="${v.id}" type="button" style="width:32px;height:32px">${icon('trash', 15, 2)}</button></div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('Log ultrasounds, anomaly scans, iron/calcium checkups & reminders.'))}</div></div>`}</div>`;

    const bagSec = `<div class="sec"><div class="t2">${esc(t('Hospital bag'))}</div><span class="cp">${bagDone}/${bag.length} ${esc(t('packed'))}</span></div>
      <div class="px" style="display:flex;flex-direction:column;gap:8px">${bag.map((b) => `<div class="gl row-item" style="padding:10px 14px"><button class="tick ${b.done ? 'on' : ''}" data-a="bbBagTog" data-id="${b.id}" type="button">${icon('check', 14, 2.7)}</button><div class="tt t2" style="font-size:14px;${b.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(b.text)}</div></div>`).join('')}</div>`;

    body = hero + kickCard + visitsSec + bagSec;
  } else {
    // BABY CARE MODE
    const logs = C.babyLogDoc().items || [];
    const feeds = logs.filter((x) => ['feed_l', 'feed_r', 'bottle', 'solid'].includes(x.kind));
    const diapers = logs.filter((x) => ['wet', 'dirty'].includes(x.kind));
    const naps = logs.filter((x) => x.kind === 'sleep');
    const lastFeed = feeds[0];
    const age = C.babyAgeLabel(prof.babyDob);
    const vax = C.babyVaccines(), vaxDone = vax.filter((x) => x.done).length;
    const miles = C.babyMilestones().filter((m) => m.kind !== 'visit');

    const babyHero = prof.babyName || prof.babyDob
      ? progressHeroCard({
          eyebrow: age || t('Baby care'),
          title: prof.babyName || t('Little one'),
          subtitle: [lastFeed ? t('Last fed {a}', { a: ago(lastFeed.at) }) : t('No feeds logged today'), prof.birthWeight ? t('Birth {w}', { w: prof.birthWeight }) : ''].filter(Boolean).join(' · '),
          pct: Math.round((vaxDone / Math.max(1, vax.length)) * 100),
          badge: `${feeds.length} · ${diapers.length} `,
          tone: 'teal',
          footerHtml: prof.pediatrician || prof.pedPhone
            ? `<div class="row2" style="margin-top:10px"><span class="cp">${esc([prof.pediatrician, prof.pedPhone].filter(Boolean).join(' · '))}</span>${prof.pedPhone ? `<a class="btn s g" href="tel:${esc(prof.pedPhone)}" style="height:28px;padding:0 10px;font-size:12px">${esc(t('Call'))}</a>` : ''}</div>`
            : '',
        })
      : `<div class="kh-hero kh-hero-teal"><div class="row2"><div><div class="t2">${esc(t('Add baby profile'))}</div><div class="cp" style="margin-top:2px">${esc(t('Auto-calculates age, Indian IAP vaccines & daily care logs.'))}</div></div><button class="btn s ac" data-a="bbSetupOpen" type="button">${esc(t('Setup'))}</button></div></div>`;

    const subBar = `<div class="px scroll-x" style="margin-top:12px">${[['today', t('Daily log')], ['vaccines', `${t('Vaccines')} (${vaxDone}/${vax.length})`], ['growth', t('Growth & Firsts')]].map(([k, l]) => `<button type="button" class="chip ${sub === k ? 'on' : ''}" data-a="pick" data-k="bb_sub" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

    let subBody = '';
    if (sub === 'today') {
      const quickBtns = `<div class="px" style="margin-top:12px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
        <button class="gl card s" data-a="bbLogQuick" data-k="feed_l" type="button" style="padding:11px 8px;text-align:center"><div style="color:#FF5A1F">${svgIcon('baby', 19, 2)}</div><div style="font-size:12px;font-weight:700;margin-top:4px">${esc(t('Feed L'))}</div></button>
        <button class="gl card s" data-a="bbLogQuick" data-k="feed_r" type="button" style="padding:11px 8px;text-align:center"><div style="color:#FF5A1F">${svgIcon('baby', 19, 2)}</div><div style="font-size:12px;font-weight:700;margin-top:4px">${esc(t('Feed R'))}</div></button>
        <button class="gl card s" data-a="bbLogOpen" data-k="bottle" type="button" style="padding:11px 8px;text-align:center"><div style="color:#FF5A1F">${svgIcon('meals', 19, 2)}</div><div style="font-size:12px;font-weight:700;margin-top:4px">${esc(t('Bottle'))}</div></button>
        <button class="gl card s" data-a="bbLogQuick" data-k="wet" type="button" style="padding:11px 8px;text-align:center"><div style="color:#111111">${svgIcon('habits', 19, 2)}</div><div style="font-size:12px;font-weight:700;margin-top:4px">${esc(t('Wet'))}</div></button>
        <button class="gl card s" data-a="bbLogQuick" data-k="dirty" type="button" style="padding:11px 8px;text-align:center"><div style="color:#111111">${svgIcon('check', 19, 2)}</div><div style="font-size:12px;font-weight:700;margin-top:4px">${esc(t('Dirty'))}</div></button>
        <button class="gl card s" data-a="bbLogOpen" data-k="sleep" type="button" style="padding:11px 8px;text-align:center"><div style="color:#FF5A1F">${svgIcon('scenes', 19, 2)}</div><div style="font-size:12px;font-weight:700;margin-top:4px">${esc(t('Nap'))}</div></button>
      </div>`;
      const logList = `<div class="sec"><div class="t2">${esc(t('Today’s timeline'))}</div><span class="cp">${naps.length} ${esc(t('naps'))}</span></div>
        <div class="px" style="display:flex;flex-direction:column;gap:8px">${logs.length ? logs.map((it) => {
          const m = LOG_META[it.kind] || ['', it.kind, 'lav'];
          return `<div class="gl card s row2" style="padding:10px 14px"><div class="row" style="gap:10px;min-width:0;flex:1"><span style="color:#FF5A1F">${svgIcon('baby', 17, 2)}</span><div style="min-width:0"><div class="t2" style="font-size:14.5px">${esc(t(m[1]))}${it.amount ? ` · ${esc(it.amount)}` : ''}</div><div class="cp" style="font-size:12px">${esc([clock(it.at), it.by ? firstName(it.by) : '', it.detail].filter(Boolean).join(' · '))}</div></div></div><button class="gb" data-a="bbLogDel" data-id="${it.id}" type="button" style="width:30px;height:30px">${icon('trash', 14, 2)}</button></div>`;
        }).join('') : `<div class="gl card s"><div class="cp">${esc(t('Tap any button above to log feeds, diapers or naps in 1 second.'))}</div></div>`}</div>`;
      subBody = quickBtns + logList;
    } else if (sub === 'vaccines') {
      subBody = `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:9px">${vax.map((v) => {
        const d = v.due ? C.daysUntil(v.due) : null;
        const badge = v.done ? pill(t('Given'), 'ok') : d != null && d < 0 ? pill(t('Due'), 'bad') : v.due ? pill(C.fmtDate(v.due)) : pill(v.stage);
        return `<div class="gl row-item" style="padding:12px 14px;${v.done ? 'opacity:.7' : ''}">
          <button class="tick ${v.done ? 'on' : ''}" data-a="bbVaxTog" data-id="${v.id}" type="button">${icon('check', 14, 2.7)}</button>
          <div class="tt" style="text-align:left">
            <div class="t2" style="font-size:14.5px;${v.done ? 'text-decoration:line-through' : ''}">${esc(v.stage)}</div>
            <div class="cp" style="font-size:12px">${esc(v.name)}</div>
          </div>
          ${badge}
        </div>`;
      }).join('')}</div>`;
    } else {
      subBody = `<div class="px" style="margin-top:12px"><button class="btn s ac w" data-a="bbMileAdd" data-k="milestone" type="button">${icon('plus', 15, 2.2)}${esc(t('Log growth or milestone'))}</button></div>
        <div class="px" style="margin-top:10px;display:flex;flex-direction:column;gap:9px">${miles.length ? miles.map((m) => `<div class="gl card s row2"><div style="min-width:0;flex:1"><div class="t2">${esc(m.title)}</div><div class="cp">${esc([C.fmtDate(m.date), m.weight ? `${m.weight} kg` : '', m.height ? `${m.height} cm` : '', m.note].filter(Boolean).join(' · '))}</div></div><button class="gb" data-a="bbMileDel" data-id="${m.id}" type="button" style="width:32px;height:32px">${icon('trash', 15, 2)}</button></div>`).join('') : empty('star', t('No milestones yet'), t('Record monthly weight, height, first smile, first roll or first words.'))}</div>`;
    }
    body = babyHero + subBar + subBody;
  }

  return {
    variant: 'care', nav: 'k', title: t('Maternity & baby'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s g" data-a="bbSetupOpen" type="button">${icon('gear', 15, 2)}${esc(t('Profile'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Maternity & baby'))}</div></div>`
      + `<div class="px" style="margin-top:12px">${seg('bb_mode', [['maternity', t('Maternity')], ['baby', t('Baby care')]], mode).replace(/data-a="pick"/g, 'data-a="bbMode"')}</div>`
      + body,
  };
};

sheets.bbSetup = () => {
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Maternity & baby profile'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="lbl" style="margin-top:12px">${esc(t('Maternity details'))}</div>
    <div class="grid2">${field(t('Mom’s name'), input('bbs_mom', { ph: 'Name' }))}${field(t('Expected due date'), `<input class="inp" id="f_bbs_edd" data-f="bbs_edd" type="date" value="${esc(F('bbs_edd', ''))}">`)}</div>
    <div class="grid2">${field(t('OB-GYN doctor'), input('bbs_doc'))}${field(t('Doctor phone'), input('bbs_dph', { type: 'tel', inputmode: 'tel' }))}</div>
    <div class="lbl" style="margin-top:14px">${esc(t('Baby details'))}</div>
    <div class="grid2">${field(t('Baby name'), input('bbs_bname', { ph: 'Aarav, Jiya…' }))}${field(t('Birth date'), `<input class="inp" id="f_bbs_dob" data-f="bbs_dob" type="date" value="${esc(F('bbs_dob', ''))}">`)}</div>
    <div class="grid2">${field(t('Birth weight'), input('bbs_bwt', { ph: '3.1 kg' }))}${field(t('Pediatrician'), input('bbs_ped'))}</div>
    ${field(t('Pediatrician phone'), input('bbs_pph', { type: 'tel', inputmode: 'tel' }))}
    <div style="margin-top:16px">${btn(t('Save profile'), 'bbSetupSave', { cls: 'w ac' })}</div>`);
};

sheets.bbLog = (sh) => {
  const k = sh.k || 'bottle';
  return sheetFrame(`<div class="row2"><div class="t1">${esc(k === 'sleep' ? t('Log nap / sleep') : t('Log bottle / solids'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(k === 'sleep' ? t('Duration (e.g. 45 min, 2 hr)') : t('Quantity (e.g. 90 ml, 1 bowl)'), input('bbl_amt', { ph: k === 'sleep' ? '45 min' : '90 ml', enter: 'bbLogSave' }))}
    ${field(t('Note (optional)'), input('bbl_note'))}
    <div style="margin-top:16px">${btn(t('Log now'), 'bbLogSave', { cls: 'w ac', d: { k } })}</div>`);
};

sheets.bbMile = (sh) => {
  const isVisit = sh.k === 'visit';
  return sheetFrame(`<div class="row2"><div class="t1">${esc(isVisit ? t('Add scan / OB-GYN visit') : t('Add growth / milestone'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Title'), input('bbm_title', { ph: isVisit ? t('Anomaly scan, Monthly checkup…') : t('First smile, 3-month weight…'), enter: 'bbMileSave' }))}
    <div class="grid2">${field(t('Date'), `<input class="inp" id="f_bbm_date" data-f="bbm_date" type="date" value="${esc(F('bbm_date', C.todayStr()))}">`)}${field(t('Weight (kg, optional)'), input('bbm_wt', { type: 'number', inputmode: 'decimal' }))}</div>
    ${!isVisit ? field(t('Height (cm, optional)'), input('bbm_ht', { type: 'number', inputmode: 'decimal' })) : ''}
    ${field(t('Notes'), input('bbm_note'))}
    <div style="margin-top:16px">${btn(t('Save'), 'bbMileSave', { cls: 'w ac', d: { k: sh.k || 'milestone' } })}</div>`);
};

Object.assign(A, {
  bbMode: async (d) => { setF('bb_mode', d.v); await C.saveBabyProfile({ mode: d.v }); emit(); },
  bbSetupOpen: () => {
    const p = C.babyProfileDoc();
    resetF({ ...S.ui.f, bbs_mom: p.momName || '', bbs_edd: p.edd || '', bbs_doc: p.doctor || '', bbs_dph: p.doctorPhone || '', bbs_bname: p.babyName || '', bbs_dob: p.babyDob || '', bbs_bwt: p.birthWeight || '', bbs_ped: p.pediatrician || '', bbs_pph: p.pedPhone || '' });
    openSheet('bbSetup');
  },
  bbSetupSave: async () => {
    closeSheet();
    await C.saveBabyProfile({ momName: F('bbs_mom', ''), edd: F('bbs_edd', ''), doctor: F('bbs_doc', ''), doctorPhone: F('bbs_dph', ''), babyName: F('bbs_bname', ''), babyDob: F('bbs_dob', ''), birthWeight: F('bbs_bwt', ''), pediatrician: F('bbs_ped', ''), pedPhone: F('bbs_pph', '') });
    toast(t('Profile saved'));
  },
  bbKick: async () => { const n = await C.addBabyKick(); undoToast(t('Kick #{n} logged', { n }), () => C.undoBabyKick()); },
  bbKickUndo: async () => { if (await C.undoBabyKick()) toast(t('Last kick removed')); },
  bbBagTog: async (d) => {
    const p = C.babyProfileDoc();
    const bag = (p.bag || C.DEFAULT_BAG).map((x) => x.id === d.id ? { ...x, done: !x.done } : x);
    await C.saveBabyProfile({ bag });
  },
  bbLogQuick: async (d) => {
    const id = await C.addBabyLog({ kind: d.k });
    undoToast(t('Logged!'), () => C.deleteBabyLog(id));
  },
  bbLogOpen: (d) => { resetF({ ...S.ui.f, bbl_amt: '', bbl_note: '' }); openSheet('bbLog', { k: d.k }); },
  bbLogSave: async (d) => {
    closeSheet();
    const id = await C.addBabyLog({ kind: d.k, amount: F('bbl_amt', ''), detail: F('bbl_note', '') });
    undoToast(t('Logged!'), () => C.deleteBabyLog(id));
  },
  bbLogDel: async (d) => { await C.deleteBabyLog(d.id); toast(t('Removed')); },
  bbVaxTog: async (d) => {
    const on = await C.toggleBabyVaccine(d.id);
    if (on) undoToast(t('Vaccine marked given'), () => C.toggleBabyVaccine(d.id));
    else toast(t('Reverted'));
  },
  bbMileAdd: (d) => { resetF({ ...S.ui.f, bbm_title: '', bbm_date: C.todayStr(), bbm_wt: '', bbm_ht: '', bbm_note: '' }); openSheet('bbMile', { k: d.k || 'milestone' }); },
  bbMileSave: async (d) => {
    const title = F('bbm_title', '').trim();
    if (!title) return;
    closeSheet();
    await C.saveBabyMilestone(null, { kind: d.k || 'milestone', title, date: F('bbm_date', C.todayStr()), weight: F('bbm_wt', ''), height: F('bbm_ht', ''), note: F('bbm_note', '') });
    toast(t('Saved'));
  },
  bbMileDel: async (d) => { await C.delCare(d.id); toast(t('Deleted')); },
});
