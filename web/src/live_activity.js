// Swiggy-Style Rich Live Activity Cards + Dynamic Island Pill + Capacitor ActivityKit Bridge
import { S, firstName, activeMembers, colorOf } from './state.js';
import { icon } from './ui.js';
import { t } from './i18n.js';
import { esc, clockShort } from './util.js';
import * as D from './data.js';
import * as C from './care.js';

function liveArtSvg(kind, accent, accent2) {
  if (kind === 'med') {
    return `<svg viewBox="0 0 92 78" width="82" height="70" aria-hidden="true" style="flex-shrink:0">
      <defs>
        <radialGradient id="laG1" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${accent}" stop-opacity=".42"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient>
        <linearGradient id="laPill" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${accent2}"/><stop offset="100%" stop-color="${accent}"/></linearGradient>
      </defs>
      <circle cx="46" cy="40" r="36" fill="url(#laG1)"/>
      <g transform="rotate(-24 46 40)">
        <rect x="16" y="25" width="60" height="28" rx="14" fill="url(#laPill)"/>
        <path d="M46 25 h16 a14 14 0 0 1 0 28 h-16 z" fill="#FFFFFF" opacity=".95"/>
        <rect x="24" y="30" width="38" height="4.5" rx="2.2" fill="#FFFFFF" opacity=".35"/>
      </g>
    </svg>`;
  }
  if (kind === 'errand') {
    return `<svg viewBox="0 0 92 78" width="82" height="70" aria-hidden="true" style="flex-shrink:0">
      <defs>
        <radialGradient id="laG2" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${accent}" stop-opacity=".40"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient>
        <linearGradient id="laBag" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${accent2}"/><stop offset="100%" stop-color="${accent}"/></linearGradient>
      </defs>
      <circle cx="46" cy="42" r="35" fill="url(#laG2)"/>
      <path d="M35 26 C35 15 57 15 57 26" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" opacity=".9"/>
      <rect x="24" y="25" width="44" height="40" rx="12" fill="url(#laBag)"/>
      <circle cx="37" cy="36" r="2.8" fill="#0F111A" opacity=".45"/>
      <circle cx="55" cy="36" r="2.8" fill="#0F111A" opacity=".45"/>
      <path d="M31 53 h30" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".32"/>
    </svg>`;
  }
  if (kind === 'bill') {
    return `<svg viewBox="0 0 92 78" width="82" height="70" aria-hidden="true" style="flex-shrink:0">
      <defs>
        <radialGradient id="laG3" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${accent}" stop-opacity=".42"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient>
        <linearGradient id="laCard" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${accent2}"/><stop offset="100%" stop-color="${accent}"/></linearGradient>
      </defs>
      <circle cx="46" cy="40" r="35" fill="url(#laG3)"/>
      <rect x="15" y="20" width="62" height="40" rx="11" fill="url(#laCard)"/>
      <rect x="15" y="30" width="62" height="7" fill="#0F111A" opacity=".45"/>
      <rect x="23" y="45" width="18" height="6" rx="3" fill="#FFFFFF" opacity=".88"/>
      <circle cx="63" cy="48" r="5" fill="#FFFFFF" opacity=".65"/>
    </svg>`;
  }
  if (kind === 'pet') {
    return `<svg viewBox="0 0 92 78" width="82" height="70" aria-hidden="true" style="flex-shrink:0">
      <defs><radialGradient id="laG4" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${accent}" stop-opacity=".40"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs>
      <circle cx="46" cy="40" r="35" fill="url(#laG4)"/>
      <ellipse cx="46" cy="49" rx="16" ry="13" fill="${accent}"/>
      <circle cx="28" cy="34" r="6.5" fill="${accent2}"/><circle cx="40" cy="24" r="6.5" fill="${accent2}"/>
      <circle cx="52" cy="24" r="6.5" fill="${accent2}"/><circle cx="64" cy="34" r="6.5" fill="${accent2}"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 92 78" width="82" height="70" aria-hidden="true" style="flex-shrink:0">
    <defs><radialGradient id="laG5" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${accent}" stop-opacity=".42"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="46" cy="40" r="35" fill="url(#laG5)"/>
    <path d="M46 18 C34 18 28 28 28 40 L24 50 H68 L64 40 C64 28 58 18 46 18 Z" fill="${accent}"/>
    <circle cx="46" cy="56" r="6" fill="${accent2}"/>
  </svg>`;
}

/**
 * Computes active Swiggy-style Live Activity items right now (countdown + progress + assignee + family backup).
 */
export function getActiveLiveCards() {
  const now = Date.now(), today = C.todayStr(), out = [];

  // 1. Active Heading Out trip (live countdown to trip end & progress of items bought)
  if (C.outingActive()) {
    const o = C.outingState(), all = C.outingList(today), left = all.filter((x) => !x.got);
    const minsLeft = Math.max(1, Math.round((o.until - now) / 60e3));
    const pct = all.length ? Math.round(((all.length - left.length) / all.length) * 100) : 50;
    out.push({
      id: 'la_outing',
      kind: 'errand',
      accent: '#FF6B2C',
      accent2: '#FFB067',
      islandText: `🛵 ${left.length} left · ${minsLeft}m`,
      eyebrow: o.snoozedUntil > now ? t('Snoozed until {t}', { t: clockShort(o.snoozedUntil) }) : t('{m} mins left · Heading out', { m: minsLeft }),
      title: left.length ? `${left[0].title}${left.length > 1 ? ` +${left.length - 1} more` : ''}` : t('All errands bought!'),
      sub: o.place ? `${o.place} · ${all.length - left.length}/${all.length} done` : `${all.length - left.length} of ${all.length} items done`,
      pct: Math.max(16, pct),
      cta: t('Open List'),
      act: 'goto',
      data: { to: 'errands' },
      secCta: t('Snooze'),
      secAct: 'erSnoozeOpen',
      secData: {},
    });
  }

  // 2. Medicine due within 45 min OR overdue today
  for (const d of C.dosesOn(today)) {
    if (d.state) continue;
    const diffMin = Math.round((d.at - now) / 60e3);
    if (diffMin <= 45) {
      const overdue = diffMin < 0;
      const pct = overdue ? 96 : Math.max(20, Math.min(92, Math.round(((60 - Math.max(0, diffMin)) / 60) * 100)));
      out.push({
        id: 'la_med_' + d.key,
        kind: 'med',
        accent: '#FF5E7E',
        accent2: '#FF9E7D',
        islandText: `💊 ${d.med.name} · ${overdue ? 'Now' : diffMin + 'm'}`,
        eyebrow: overdue ? t('Due {m} mins ago · Medicine', { m: Math.abs(diffMin) }) : diffMin === 0 ? t('Due right now · Medicine') : t('Due in {m} mins · Medicine', { m: diffMin }),
        title: `${d.med.name}${d.med.strength ? ' ' + d.med.strength : ''}`,
        sub: `${C.medWhoName(d.med)} · ${C.medQty(d.qty, d.med.form)}${d.med.notify === 'family' ? ' · ' + t('Family alert') : ''}`,
        pct,
        cta: t('Mark Taken'),
        act: 'bpMarkMed',
        data: { id: d.med.id, tm: d.time },
        secCta: t('Skip'),
        secAct: 'mdMark',
        secData: { id: d.med.id, tm: d.time, s: 'skipped' },
      });
    }
  }

  // 3. Bills & Finances due today or overdue (shows Assignee + Family backup!)
  for (const f of C.finList().filter((x) => !x.done)) {
    const days = C.daysUntil(f.due, today);
    if (days != null && days <= 1) {
      const asg = f.assignedTo ? firstName(f.assignedTo) : '';
      out.push({
        id: 'la_fin_' + f.id,
        kind: 'bill',
        accent: '#F97316',
        accent2: '#FDBA74',
        islandText: `⚡ ${f.name} · ${C.money(f.amount)}`,
        eyebrow: days < 0 ? t('Overdue by {d}d · Finance', { d: Math.abs(days) }) : days === 0 ? t('Due today · Finance') : t('Due tomorrow · Finance'),
        title: `${f.name} · ${C.money(f.amount)}`,
        sub: asg ? t('Assigned to {n} · Family backup ON', { n: asg }) : (f.bank || t('Tap Mark Paid once settled')),
        pct: days < 0 ? 95 : days === 0 ? 82 : 60,
        cta: t('Mark Paid'),
        act: 'finPay',
        data: { id: f.id },
        secCta: t('Open'),
        secAct: 'goto',
        secData: { to: 'finances' },
      });
    }
  }
  for (const b of C.billsList().filter((x) => !x.done)) {
    const days = C.daysUntil(b.due, today);
    if (days != null && days <= 1) {
      const asg = b.assignedTo ? firstName(b.assignedTo) : '';
      out.push({
        id: 'la_bl_' + b.id,
        kind: 'bill',
        accent: '#F97316',
        accent2: '#FDBA74',
        islandText: `⚡ ${b.name}${b.amount ? ' · ' + C.money(b.amount) : ''}`,
        eyebrow: days < 0 ? t('Overdue · Bill') : days === 0 ? t('Due today · Bill') : t('Due tomorrow · Bill'),
        title: `${b.name}${b.amount ? ' · ' + C.money(b.amount) : ''}`,
        sub: asg ? t('Assigned to {n} · Family backup ON', { n: asg }) : t('Family bill reminder'),
        pct: days < 0 ? 94 : days === 0 ? 80 : 58,
        cta: t('Mark Paid'),
        act: 'blPay',
        data: { id: b.id },
        secCta: t('Open'),
        secAct: 'goto',
        secData: { to: 'bills' },
      });
    }
  }

  // 4. Fired active reminders not yet covered above
  for (const a of D.attention()) {
    if (a.k !== 'done') continue;
    const r = a.r;
    if (r.d?.medId || r.d?.finId || r.d?.billId) continue;
    const minsAgo = r.firedAt ? Math.max(0, Math.round((now - r.firedAt) / 60e3)) : 0;
    const asg = r.d?.assignedTo ? firstName(r.d.assignedTo) : '';
    out.push({
      id: 'la_rem_' + r.id,
      kind: r.d?.tpl === 'pet' ? 'pet' : 'misc',
      accent: '#FF7A30',
      accent2: '#FFC078',
      islandText: `🔔 ${String(r.d?.text || '').slice(0, 18)}`,
      eyebrow: minsAgo > 0 ? t('Active {m}m ago · Live alert', { m: minsAgo }) : t('Due now · Live alert'),
      title: String(r.d?.text || t('Reminder')),
      sub: asg ? t('Assigned to {n} · Family backup ON', { n: asg }) : (r.owner === S.me?.id ? t('Your reminder') : t('From {n}', { n: firstName(r.owner) })),
      pct: Math.min(95, 55 + minsAgo * 2),
      cta: t('Mark Done'),
      act: 'bellAct',
      data: { id: r.id },
      secCta: t('Snooze 10m'),
      secAct: 'bellSnooze',
      secData: { id: r.id, m: '10' },
    });
  }

  return out.slice(0, 6);
}

/**
 * Swiggy-style Dark Obsidian Live Activity Card Deck
 */
export function renderSwiggyLiveDeck(cards = getActiveLiveCards()) {
  if (!cards.length) return '';
  const single = cards.length === 1;
  const html = cards.map((c) => {
    const dAttrs = Object.entries(c.data || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
    const sAttrs = Object.entries(c.secData || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
    return `<div class="kh-live-card ${single ? 'single' : ''}" style="--la-ac:${c.accent};--la-ac2:${c.accent2}">
      <div class="kh-live-badge" aria-hidden="true">${icon('home', 13, 2.4)}</div>
      <div class="row2" style="align-items:center;gap:10px">
        <div style="min-width:0;flex:1">
          <div class="kh-live-ey">${esc(c.eyebrow)}</div>
          <div class="kh-live-title">${esc(c.title)}</div>
          <div class="kh-live-sub">${esc(c.sub)}</div>
        </div>
        ${liveArtSvg(c.kind, c.accent, c.accent2)}
      </div>
      <div class="kh-live-track">
        <div class="kh-live-fill" style="width:${c.pct}%"><i class="kh-live-knob"></i></div>
      </div>
      <div class="row" style="gap:8px;margin-top:11px">
        <button class="kh-live-btn-pri" data-a="${esc(c.act)}" ${dAttrs} type="button">${icon('check', 14, 2.7)}${esc(c.cta)}</button>
        ${c.secCta ? `<button class="kh-live-btn-sec" data-a="${esc(c.secAct)}" ${sAttrs} type="button">${esc(c.secCta)}</button>` : ''}
      </div>
    </div>`;
  }).join('');
  return `<div class="kh-live-deck">${html}</div>`;
}

/**
 * Compact Swiggy-style Dynamic Island Pill (great inside Care / Family / Bell header)
 */
export function renderDynamicIslandPill() {
  const top = getActiveLiveCards()[0];
  if (!top) return '';
  return `<button type="button" class="kh-island-pill" data-a="openBell">
    <span class="kh-island-dot" style="background:${top.accent}"></span>
    <span class="kh-island-txt">${esc(top.islandText)}</span>
    <span class="kh-island-tag">${esc(t('Live'))}</span>
  </button>`;
}

/**
 * Native iOS Capacitor ActivityKit Bridge (no-op on web PWA; activates automatically when wrapped with Capacitor ActivityKit plugin)
 */
let lastNativeSig = '';
export function syncNativeLiveActivity() {
  const plugin = typeof window !== 'undefined' && (window.Capacitor?.Plugins?.LiveActivities || window.Capacitor?.Plugins?.ActivityKit);
  if (!plugin) return;
  const top = getActiveLiveCards()[0] || null;
  const sig = top ? `${top.id}:${top.eyebrow}:${top.pct}` : 'none';
  if (sig === lastNativeSig) return;
  lastNativeSig = sig;
  if (top) {
    plugin.startOrUpdate?.({
      id: top.id,
      eyebrow: top.eyebrow,
      title: top.title,
      subtitle: top.sub,
      progress: top.pct / 100,
      accentHex: top.accent,
      kind: top.kind,
    }).catch?.(() => {});
  } else {
    plugin.endAll?.().catch?.(() => {});
  }
}
