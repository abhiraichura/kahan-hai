// Compact Daylight Liquid Glass Live Activity Cards + Frosted Live Pill + Capacitor ActivityKit Bridge
import { S, firstName } from './state.js';
import { icon } from './ui.js';
import { t } from './i18n.js';
import { esc, clockShort, clock, ago } from './util.js';
import * as D from './data.js';
import * as C from './care.js';
import * as J from './journey.js';

const TONES = {
  med:    { ic: 'pill',   tone: 'rose',  ac: '#E11D48', ac2: '#FB7185', aura: 'rgba(244,63,94,.16)',  ring: 'rgba(244,63,94,.24)',  txt: '#BE123C' },
  errand: { ic: 'bag',    tone: 'teal',  ac: '#0F766E', ac2: '#2DD4BF', aura: 'rgba(20,184,166,.16)', ring: 'rgba(20,184,166,.24)', txt: '#0F766E' },
  bill:   { ic: 'wallet', tone: 'amber', ac: '#D97706', ac2: '#FBBF24', aura: 'rgba(245,158,11,.17)', ring: 'rgba(245,158,11,.25)', txt: '#B45309' },
  pet:    { ic: 'heart',  tone: 'green', ac: '#059669', ac2: '#34D399', aura: 'rgba(16,185,129,.16)', ring: 'rgba(16,185,129,.24)', txt: '#047857' },
  misc:   { ic: 'bell',   tone: 'lav',   ac: '#5B6CF6', ac2: '#8A6BF6', aura: 'rgba(91,108,246,.16)', ring: 'rgba(91,108,246,.24)', txt: '#4338CA' },
  journey:{ ic: 'plane',  tone: 'lav',   ac: '#5B6CF6', ac2: '#60A5FA', aura: 'rgba(96,165,250,.18)', ring: 'rgba(91,108,246,.26)', txt: '#3730A3' },
};

export function getActiveLiveCards() {
  const now = Date.now(), today = C.todayStr(), out = [];

  // 0. Active Family Journeys (sentence-first live card on Home & Lock Screen bridge!)
  for (const trip of J.activeJourneys().slice(0, 2)) {
    const f = J.fuseJourneyState(trip, now);
    const doneLegs = f.legs.filter((l) => l.state === 'arrived').length;
    const pct = f.legs.length ? Math.max(18, Math.round(((doneLegs + 0.45) / f.legs.length) * 100)) : 45;
    const etaTxt = f.eta ? J.fmtLocalTime(f.eta) : '';
    out.push({
      id: 'la_jrn_' + trip.id,
      recId: trip.id,
      kind: 'journey',
      islandText: `${trip.travelerName} → ${f.finalLeg?.to || trip.title}${etaTxt ? ' · ~' + etaTxt : ''}`,
      eyebrow: f.connectionAlert?.severity === 'missed'
        ? t('Missed connection · Journey')
        : trip.status === 'paused'
          ? t('Sharing paused · Journey')
          : `${t('Live Journey')}${etaTxt ? ` · ETA ~${etaTxt}` : ''}`,
      title: f.storySentence,
      sub: [f.confidence + ' ' + t('confidence'), trip.telemetry?.updatedAt ? t('Updated {a}', { a: ago(trip.telemetry.updatedAt) }) : ''].filter(Boolean).join(' · '),
      pct: Math.min(96, pct),
      cta: t('Open'),
      act: 'jOpen',
      data: { id: trip.id },
      secCta: t('Share'),
      secAct: 'jShareOpen',
      secData: { id: trip.id },
    });
  }

  // 1. Active Heading Out trip
  if (C.outingActive()) {
    const o = C.outingState(), all = C.outingList(today), left = all.filter((x) => !x.got);
    const minsLeft = Math.max(1, Math.round((o.until - now) / 60e3));
    const pct = all.length ? Math.round(((all.length - left.length) / all.length) * 100) : 50;
    const isSnoozed = o.snoozedUntil > now;
    out.push({
      id: 'la_outing',
      recId: 'crem_outing_nudge',
      kind: 'errand',
      islandText: `${left.length} ${t('left')} · ${minsLeft}m`,
      eyebrow: isSnoozed ? t('Snoozed until {t}', { t: clock(o.snoozedUntil) }) : t('{m}m left · Heading out', { m: minsLeft }),
      title: left.length ? `${left[0].title}${left.length > 1 ? ` +${left.length - 1}` : ''}` : t('All errands bought'),
      sub: o.place ? `${o.place} · ${all.length - left.length}/${all.length}` : `${all.length - left.length}/${all.length} ${t('done')}`,
      pct: Math.max(14, pct),
      cta: t('List'),
      act: 'goto',
      data: { to: 'errands' },
      secCta: isSnoozed ? t('Resume') : t('Snooze'),
      secAct: isSnoozed ? 'erResume' : 'erSnoozeOpen',
      secData: {},
    });
  }

  // 2. Medicine due within 45 min OR overdue today (respecting snoozed reminder state!)
  for (const d of C.dosesOn(today)) {
    if (d.state) continue;
    const diffMin = Math.round((d.at - now) / 60e3);
    const linkedRem = D.reminders().find((r) => r.d?.medId === d.med.id && r.d?.medTime === d.time);
    const su = linkedRem ? D.snoozedUntil(linkedRem, now) : null;
    if (diffMin <= 45 || su) {
      const overdue = diffMin < 0 && !su;
      const snzMins = su ? Math.max(1, Math.ceil((su - now) / 60e3)) : 0;
      const pct = su ? 45 : overdue ? 96 : Math.max(20, Math.min(92, Math.round(((60 - Math.max(0, diffMin)) / 60) * 100)));
      out.push({
        id: 'la_med_' + d.key,
        recId: linkedRem?.id || '',
        kind: 'med',
        islandText: su ? `${d.med.name} · ${t('Snoozed')} ${snzMins}m` : `${d.med.name} · ${overdue ? t('Now') : diffMin + 'm'}`,
        eyebrow: su
          ? t('Snoozed until {t} ({m}m)', { t: clock(su), m: snzMins })
          : overdue ? t('{m}m overdue · Medicine', { m: Math.abs(diffMin) }) : diffMin === 0 ? t('Due now · Medicine') : t('In {m}m · Medicine', { m: diffMin }),
        title: `${d.med.name}${d.med.strength ? ' ' + d.med.strength : ''}`,
        sub: `${C.medWhoName(d.med)} · ${C.medQty(d.qty, d.med.form)}`,
        pct,
        snoozed: !!su,
        cta: t('Taken'),
        act: 'bpMarkMed',
        data: { id: d.med.id, tm: d.time },
        secCta: su && linkedRem ? t('Wake') : (linkedRem && (overdue || D.needsCheckin(linkedRem, now))) ? t('Options') : linkedRem ? t('10m') : t('Skip'),
        secAct: su && linkedRem ? 'bellUnsnooze' : (linkedRem && (overdue || D.needsCheckin(linkedRem, now))) ? 'checkinOpen' : linkedRem ? 'bellSnooze' : 'mdMark',
        secData: su && linkedRem ? { id: linkedRem.id } : (linkedRem && (overdue || D.needsCheckin(linkedRem, now))) ? { id: linkedRem.id } : linkedRem ? { id: linkedRem.id, m: '10' } : { id: d.med.id, tm: d.time, s: 'skipped' },
      });
    }
  }

  // 3. Finances & Bills due today/tomorrow/overdue
  for (const f of C.finList().filter((x) => !x.done)) {
    const days = C.daysUntil(f.due, today);
    if (days != null && days <= 1) {
      const asg = f.assignedTo ? firstName(f.assignedTo) : '';
      const linkedRem = D.reminders().find((r) => r.d?.finId === f.id);
      const su = linkedRem ? D.snoozedUntil(linkedRem, now) : null;
      const snzMins = su ? Math.max(1, Math.ceil((su - now) / 60e3)) : 0;
      out.push({
        id: 'la_fin_' + f.id,
        recId: linkedRem?.id || '',
        kind: 'bill',
        islandText: `${f.name} · ${C.money(f.amount)}`,
        eyebrow: su ? t('Snoozed until {t} ({m}m)', { t: clock(su), m: snzMins }) : days < 0 ? t('Overdue {d}d · Finance', { d: Math.abs(days) }) : days === 0 ? t('Due today · Finance') : t('Due tomorrow · Finance'),
        title: `${f.name} · ${C.money(f.amount)}`,
        sub: asg ? t('For {n} · Family backup', { n: asg }) : (f.bank || t('Tap Paid once settled')),
        pct: su ? 45 : days < 0 ? 94 : days === 0 ? 80 : 58,
        snoozed: !!su,
        cta: t('Paid'),
        act: 'finPay',
        data: { id: f.id },
        secCta: su && linkedRem ? t('Wake') : linkedRem ? t('1h') : t('Open'),
        secAct: su && linkedRem ? 'bellUnsnooze' : linkedRem ? 'bellSnooze' : 'goto',
        secData: su && linkedRem ? { id: linkedRem.id } : linkedRem ? { id: linkedRem.id, m: '60' } : { to: 'finances' },
      });
    }
  }
  for (const b of C.billsList().filter((x) => !x.done)) {
    const days = C.daysUntil(b.due, today);
    if (days != null && days <= 1) {
      const asg = b.assignedTo ? firstName(b.assignedTo) : '';
      const linkedRem = D.reminders().find((r) => r.d?.billId === b.id);
      const su = linkedRem ? D.snoozedUntil(linkedRem, now) : null;
      const snzMins = su ? Math.max(1, Math.ceil((su - now) / 60e3)) : 0;
      out.push({
        id: 'la_bl_' + b.id,
        recId: linkedRem?.id || '',
        kind: 'bill',
        islandText: `${b.name}${b.amount ? ' · ' + C.money(b.amount) : ''}`,
        eyebrow: su ? t('Snoozed until {t} ({m}m)', { t: clock(su), m: snzMins }) : days < 0 ? t('Overdue · Bill') : days === 0 ? t('Due today · Bill') : t('Due tomorrow · Bill'),
        title: `${b.name}${b.amount ? ' · ' + C.money(b.amount) : ''}`,
        sub: asg ? t('For {n} · Family backup', { n: asg }) : t('Family bill'),
        pct: su ? 45 : days < 0 ? 94 : days === 0 ? 80 : 58,
        snoozed: !!su,
        cta: t('Paid'),
        act: 'blPay',
        data: { id: b.id },
        secCta: su && linkedRem ? t('Wake') : linkedRem ? t('1h') : t('Open'),
        secAct: su && linkedRem ? 'bellUnsnooze' : linkedRem ? 'bellSnooze' : 'goto',
        secData: su && linkedRem ? { id: linkedRem.id } : linkedRem ? { id: linkedRem.id, m: '60' } : { to: 'bills' },
      });
    }
  }

  // 4. Other active/snoozed fired reminders
  for (const a of D.attention()) {
    if (a.k !== 'done') continue;
    const r = a.r;
    if (r.d?.medId || r.d?.finId || r.d?.billId || r.d?.journeyId || r.d?.infoOnly || r.meta?.infoOnly || String(r.id || '').startsWith('crem_jrn_')) continue;
    const su = a.snoozedUntil;
    const snzMins = su ? Math.max(1, Math.ceil((su - now) / 60e3)) : 0;
    const minsAgo = r.firedAt ? Math.max(0, Math.round((now - r.firedAt) / 60e3)) : 0;
    const asg = r.d?.assignedTo ? firstName(r.d.assignedTo) : '';
    out.push({
      id: 'la_rem_' + r.id,
      recId: r.id,
      kind: r.d?.tpl === 'pet' ? 'pet' : 'misc',
      islandText: su ? `${String(r.d?.text || '').slice(0, 16)} · ${snzMins}m` : String(r.d?.text || '').slice(0, 22),
      eyebrow: su ? t('Snoozed until {t} ({m}m)', { t: clock(su), m: snzMins }) : minsAgo > 0 ? t('{m}m ago · Reminder', { m: minsAgo }) : t('Due now · Reminder'),
      title: String(r.d?.text || t('Reminder')),
      sub: asg ? t('For {n} · Family backup', { n: asg }) : (r.owner === S.me?.id ? t('Your reminder') : t('From {n}', { n: firstName(r.owner) })),
      pct: su ? 40 : Math.min(95, 55 + minsAgo * 2),
      snoozed: !!su,
      cta: t('Done'),
      act: 'bellAct',
      data: { id: r.id },
      secCta: su ? t('Wake') : a.checkin ? t('Options') : t('10m'),
      secAct: su ? 'bellUnsnooze' : a.checkin ? 'checkinOpen' : 'bellSnooze',
      secData: su ? { id: r.id } : a.checkin ? { id: r.id } : { id: r.id, m: '10' },
    });
  }

  return out.slice(0, 6);
}

export function renderSwiggyLiveDeck(cards = getActiveLiveCards()) {
  if (!cards.length) return '';
  const single = cards.length === 1;
  const html = cards.map((c) => {
    const th = TONES[c.kind] || TONES.misc;
    const dAttrs = Object.entries(c.data || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
    const sAttrs = Object.entries(c.secData || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
    return `<div class="kh-live-card ${single ? 'single' : ''}" style="--la-ac:${th.ac};--la-ac2:${th.ac2};--la-aura:${th.aura};--la-ring:${th.ring};--la-txt:${th.txt};${c.snoozed ? 'opacity:.84' : ''}">
      <div class="row2" style="align-items:center;gap:10px">
        <span class="ib ${th.tone}" style="width:34px;height:34px;border-radius:11px;flex-shrink:0">${icon(c.snoozed ? 'clock' : th.ic, 16, 2.2)}</span>
        <div style="min-width:0;flex:1">
          <div class="kh-live-ey">${esc(c.eyebrow)}</div>
          <div class="kh-live-title">${esc(c.title)}</div>
          <div class="kh-live-sub">${esc(c.sub)}</div>
        </div>
        <div class="row" style="gap:5px;flex-shrink:0">
          <button class="kh-live-btn-pri" data-a="${esc(c.act)}" ${dAttrs} type="button">${icon('check', 12, 2.7)}${esc(c.cta)}</button>
          ${c.secCta ? `<button class="kh-live-btn-sec" data-a="${esc(c.secAct)}" ${sAttrs} type="button">${esc(c.secCta)}</button>` : ''}
        </div>
      </div>
      <div class="kh-live-track"><div class="kh-live-fill" style="width:${c.pct}%"><i class="kh-live-knob"></i></div></div>
    </div>`;
  }).join('');
  return `<div class="kh-live-deck">${html}</div>`;
}

export function renderDynamicIslandPill() {
  const sos = C.sosActive();
  if (sos) {
    return `<button type="button" class="kh-island-pill" data-a="goto" data-to="emergency" style="--la-ac:#E11D48;--la-ring:rgba(225,29,72,.45);--la-aura:rgba(244,63,94,.22);--la-txt:#BE123C">
      <span class="kh-island-dot" style="background:#E11D48"></span>
      <span class="kh-island-txt">🚨 ${esc(t('LIVE SOS · {n}', { n: sos.whoName || t('Family') }))}</span>
      <span class="kh-island-tag">${esc(t('Respond'))}</span>
    </button>`;
  }
  const top = getActiveLiveCards()[0];
  if (!top) return '';
  const th = TONES[top.kind] || TONES.misc;
  return `<button type="button" class="kh-island-pill" data-a="openBell" style="--la-ac:${th.ac};--la-ring:${th.ring};--la-aura:${th.aura};--la-txt:${th.txt}">
    <span class="kh-island-dot" style="background:${th.ac}"></span>
    <span class="kh-island-txt">${esc(top.islandText)}</span>
    <span class="kh-island-tag">${esc(top.snoozed ? t('Snoozed') : t('Live'))}</span>
  </button>`;
}

let lastNativeSig = '';
export function syncNativeLiveActivity() {
  const plugin = typeof window !== 'undefined' && (window.Capacitor?.Plugins?.LiveActivities || window.Capacitor?.Plugins?.ActivityKit);
  if (!plugin) return;
  const top = getActiveLiveCards()[0] || null;
  const sig = top ? `${top.id}:${top.eyebrow}:${top.pct}` : 'none';
  if (sig === lastNativeSig) return;
  lastNativeSig = sig;
  if (top) {
    const th = TONES[top.kind] || TONES.misc;
    plugin.startOrUpdate?.({
      id: top.id,
      eyebrow: top.eyebrow,
      title: top.title,
      subtitle: top.sub,
      progress: top.pct / 100,
      accentHex: th.ac,
      kind: top.kind,
    }).catch?.(() => {});
  } else {
    plugin.endAll?.().catch?.(() => {});
  }
}
