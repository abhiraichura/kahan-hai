// Home Pulse: Daily & Weekly Motivation, Household Streak, 7-Day Rhythm Chart, Family Teamwork & Badges.
import { S, toast, colorOf, memberById } from '../state.js';
import { A, views, icon, backBar, pill } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { progressHeroCard } from '../art/orbital.js';
import { svgIcon } from '../art/loci_icons.js';
import * as C from '../care.js';

const BAR_GRADS = {
  rose:  'linear-gradient(90deg,#FF8238,#FF5A1F)',
  amber: 'linear-gradient(90deg,#FF8238,#FF5A1F)',
  green: 'linear-gradient(90deg,#FF8238,#FF5A1F)',
  teal:  'linear-gradient(90deg,#FF8238,#FF5A1F)',
  lav:   'linear-gradient(90deg,#FF8238,#FF5A1F)',
};

views.pulse = () => {
  const p = C.computeHomePulse();
  const maxWins = Math.max(4, ...p.days.map((d) => d.wins));
  const unlockedCnt = p.badges.filter((b) => b.unlocked).length;

  const moodLine = p.harmony >= 85
    ? t('Your home is glowing in rhythm today!')
    : p.harmony >= 60
      ? t('Great momentum — a couple of small wins left today.')
      : t('Fresh start — complete one quick task to spark today’s streak.');

  const hero = progressHeroCard({
    eyebrow: p.streak > 0 ? `${t('{n}-day home streak', { n: p.streak })}` : t('Daily home harmony'),
    title: `${p.harmony}% ${t('Home Harmony')}`,
    subtitle: moodLine,
    pct: p.harmony,
    badge: `${p.weekWins} ${t('wins · 7d')}`,
    tone: p.harmony >= 75 ? 'green' : p.harmony >= 50 ? 'lav' : 'amber',
  });

  const statRow = `<div class="px stat3" style="margin-top:10px">
    <div class="gl stat"><b>${p.streak}</b><span>${esc(t('Day streak'))}</span></div>
    <div class="gl stat"><b>${p.todayWins}</b><span>${esc(t('Wins today'))}</span></div>
    <div class="gl stat"><b>${unlockedCnt}/${p.badges.length}</b><span>${esc(t('Badges'))}</span></div>
  </div>`;

  // Crisp 7-Day Rhythm Bar Chart (Daylight Glass)
  const chartCard = `<div class="sec"><div class="t2">${esc(t('7-day momentum'))}</div><span class="cp">${esc(t('{n} total care wins', { n: p.weekWins }))}</span></div>
    <div class="gl card" style="margin:0 22px;padding:16px 14px 12px">
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;align-items:end;height:112px">
        ${p.days.map((d) => {
          const h = d.wins > 0 ? Math.max(18, Math.round((d.wins / maxWins) * 86)) : 10;
          const fill = d.isToday
            ? 'linear-gradient(180deg,#FF8238,#FF5A1F)'
            : d.wins > 0
              ? 'linear-gradient(180deg,#FF8238,#FF5A1F)'
              : 'rgba(126,142,186,0.18)';
          return `<div style="display:flex;flex-direction:column;align-items:center;gap:5px">
            <span style="font-size:11px;font-weight:700;color:${d.isToday ? '#FF5A1F' : 'var(--kh-ink2)'}">${d.wins || ''}</span>
            <div style="width:100%;max-width:26px;height:${h}px;border-radius:999px;background:${fill};box-shadow:${d.wins > 0 ? '0 4px 12px rgba(91,108,246,.22)' : 'none'}"></div>
            <span style="font-size:11px;font-weight:${d.isToday ? 800 : 600};color:${d.isToday ? 'var(--kh-ink)' : 'var(--kh-ink2)'}">${esc(d.label)}</span>
          </div>`;
        }).join('')}
      </div>
    </div>`;

  // Family Teamwork Card
  const maxTeam = Math.max(1, ...p.team.map((m) => m.wins));
  const teamCard = p.team.length ? `<div class="sec"><div class="t2">${esc(t('Family teamwork · 7d'))}</div></div>
    <div class="gl card" style="margin:0 22px;padding:14px 16px;display:flex;flex-direction:column;gap:12px">
      ${p.team.map((tm, idx) => {
        const mem = memberById(tm.id), c = colorOf(mem);
        const pct = Math.round((tm.wins / maxTeam) * 100);
        const medal = idx === 0 && tm.wins > 0 ? '' : '';
        return `<div>
          <div class="row2">
            <div class="row" style="gap:9px">
              <span style="width:28px;height:28px;border-radius:50%;background:${c.bg};color:${c.fg};display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800">${esc((mem?.name || tm.name || '?')[0].toUpperCase())}</span>
              <span class="t2" style="font-size:14.5px">${medal}${esc(tm.name)}</span>
            </div>
            <span class="cp" style="font-weight:700;color:var(--kh-ink)">${tm.wins} ${esc(t('wins'))}</span>
          </div>
          <div class="kh-bar" style="margin-top:6px;height:6px"><div class="kh-bar-fill" style="width:${Math.max(tm.wins ? 10 : 0, pct)}%;background:${idx === 0 ? 'linear-gradient(90deg,#FF8238,#FF5A1F)' : 'linear-gradient(90deg,#FF8238,#FF5A1F)'}"></div></div>
        </div>`;
      }).join('')}
    </div>` : '';

  // Domain Balance Card
  const domainCard = `<div class="sec"><div class="t2">${esc(t('Life balance'))}</div></div>
    <div class="gl card" style="margin:0 22px;padding:6px 15px">
      ${p.domains.map((dom, idx) => `${idx ? '<div class="hr" style="margin:0"></div>' : ''}<button type="button" data-a="goto" data-to="${dom.to}" style="width:100%;padding:10px 0;text-align:left">
        <div class="row2"><span class="t2" style="font-size:14.5px">${esc(dom.label)}</span><span class="cp" style="font-weight:700;color:var(--kh-ink)">${dom.pct}%</span></div>
        <div class="kh-bar" style="margin-top:6px;height:6px"><div class="kh-bar-fill" style="width:${dom.pct}%;background:${BAR_GRADS[dom.tone] || BAR_GRADS.lav}"></div></div>
      </button>`).join('')}
    </div>`;

  // Unlockable Badges Grid
  const badgesHtml = `<div class="sec"><div class="t2">${esc(t('Milestones & badges'))}</div></div>
    <div class="px" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      ${p.badges.map((b) => `<div class="gl card s" style="padding:13px;${b.unlocked ? 'background:radial-gradient(95% 95% at 0% 0%,rgba(220,243,238,.78) 0%,rgba(255,255,255,0) 65%),linear-gradient(180deg,rgba(255,255,255,.95),rgba(255,255,255,.80)) !important' : 'opacity:.58;filter:grayscale(.75)'}">
        <div class="row2"><span class="ib" style="width:34px;height:34px;border-radius:11px">${svgIcon('trophy', 17, 2)}</span>${b.unlocked ? pill(t('Earned'), 'ok') : pill(t('Locked'))}</div>
        <div class="t2" style="font-size:14px;margin-top:8px">${esc(b.title)}</div>
        <div class="cp" style="font-size:11.5px;margin-top:2px">${esc(b.sub)}</div>
      </div>`).join('')}
    </div>`;

  return {
    variant: 'care', nav: 'k', title: t('Home Pulse'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s g" data-a="pulseCopy" type="button">${icon('copy', 14, 2)}${esc(t('Share'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Home Pulse'))}</div><div class="cp">${esc(t('Daily rhythm, streaks & family wins'))}</div></div>`
      + hero + statRow + chartCard + teamCard + domainCard + badgesHtml,
  };
};

Object.assign(A, {
  pulseCopy: async () => {
    try {
      await navigator.clipboard.writeText(C.pulseWeeklyText());
      toast(t('Weekly Pulse copied — paste in Family Chat!'));
    } catch {
      toast(t('Could not copy'));
    }
  },
});
