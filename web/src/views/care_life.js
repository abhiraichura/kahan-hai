// Loci Life Suite (Part 1): Mini-Projects, Habit Tracker, Mild Family Micro-Games & Unified Family Calendar.
import { S, emit, toast, undoToast, activeMembers, firstName, sendMsg, colorOf, memberById } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, go, backBar, field, input, select, seg, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { progressHeroCard } from '../art/orbital.js';
import { svgIcon } from '../art/loci_icons.js';
import * as C from '../care.js';
import * as LF from '../life.js';

// =========================================================================
// 1. MINI-PROJECTS (#/projects)
// =========================================================================
views.projects = () => {
  const list = LF.projectsList();
  const active = list.filter((p) => !p.archived);
  const done = list.filter((p) => p.archived);
  const totalTasks = active.reduce((s, p) => s + (p.tasks?.length || 0), 0);
  const doneTasks = active.reduce((s, p) => s + (p.tasks || []).filter((x) => x.done).length, 0);

  const hero = active.length ? progressHeroCard({
    eyebrow: t('Active mini-projects'),
    title: t('{n} projects in motion', { n: active.length }),
    subtitle: t('{a} of {b} steps completed · link any step to Heading Out or Spend', { a: doneTasks, b: totalTasks }),
    pct: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0,
    badge: `${doneTasks}/${totalTasks}`,
    tone: 'lav',
  }) : '';

  const renderProj = (p) => {
    const tks = p.tasks || [];
    const dc = tks.filter((x) => x.done).length;
    const pct = tks.length ? Math.round((dc / tks.length) * 100) : 0;
    const spent = tks.reduce((s, x) => s + (x.done || x.spentLogged ? (+x.cost || 0) : 0), 0);
    const budgetBar = p.budget
      ? `<div class="cp" style="margin-top:6px;font-size:12px">${esc(t('Budget'))}: <b>${C.money(spent)}</b> / ${C.money(p.budget)}</div>`
      : '';
    return `<div class="gl card" style="padding:15px 16px;${p.archived ? 'opacity:.68' : ''}">
      <div class="row2" style="align-items:flex-start">
        <button type="button" data-a="prEdit" data-id="${p.id}" style="flex:1;text-align:left;min-width:0;background:none;border:0;padding:0;cursor:pointer">
          <div class="t2" style="font-size:16.5px">${esc('')} ${esc(p.title)}</div>
          <div class="cp" style="margin-top:2px;font-size:12px">${esc([p.due ? `${t('Target')} ${C.fmtDate(p.due)}` : '', p.scope === 'me' ? t('Only you') : t('Family'), `${dc}/${tks.length} ${t('steps')}`].filter(Boolean).join(' · '))}</div>
        </button>
        <div class="row" style="gap:5px">
          <button class="btn s ac" data-a="prTaskOpen" data-id="${p.id}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">+ ${esc(t('Step'))}</button>
          <button class="gb" data-a="prDel" data-id="${p.id}" type="button" style="width:30px;height:30px">${icon('trash', 14, 2)}</button>
        </div>
      </div>
      ${budgetBar}
      <div class="kh-bar" style="height:6px;margin-top:8px"><div class="kh-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,#FF8238,#FF5A1F)"></div></div>
      ${tks.length ? `<div style="margin-top:10px;display:flex;flex-direction:column;gap:7px">${tks.map((tk) => `<div class="row2" style="gap:8px;padding-top:7px;border-top:1px solid var(--hair)">
        <button type="button" class="tick ${tk.done ? 'on' : ''}" data-a="prTaskTog" data-pid="${p.id}" data-tid="${tk.id}" style="width:24px;height:24px">${icon('check', 12, 2.7)}</button>
        <div style="flex:1;min-width:0">
          <div style="font-size:13.5px;font-weight:700;color:var(--kh-ink);${tk.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(tk.text)}</div>
          <div class="cp" style="font-size:11px">${esc([tk.assignedTo ? firstName(tk.assignedTo) : '', tk.cost > 0 ? C.money(tk.cost) : '', tk.spentLogged ? t('Logged in Spend') : ''].filter(Boolean).join(' · '))}</div>
        </div>
        <div class="row" style="gap:4px">
          ${!tk.done ? `<button class="btn s g" data-a="prToOut" data-pid="${p.id}" data-tid="${tk.id}" type="button" style="height:27px;padding:0 8px;font-size:10.5px">+ ${esc(t('Outing'))}</button>` : ''}
          ${tk.cost > 0 && !tk.spentLogged ? `<button class="btn s g" data-a="prToSpend" data-pid="${p.id}" data-tid="${tk.id}" type="button" style="height:27px;padding:0 8px;font-size:10.5px">+ ₹</button>` : ''}
          <button class="gb" data-a="prTaskDel" data-pid="${p.id}" data-tid="${tk.id}" type="button" style="width:26px;height:26px">${icon('x', 12, 2.2)}</button>
        </div>
      </div>`).join('')}</div>` : `<div class="cp" style="margin-top:8px;font-size:12px">${esc(t('Tap + Step to break this project into bite-sized actions.'))}</div>`}
    </div>`;
  };

  const body = list.length
    ? `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:12px">${[...active, ...done].map(renderProj).join('')}</div>`
    : `<div class="px" style="margin-top:18px">${empty('file', t('No mini-projects yet'), t('Track kitchen repairs, trip prep, school admissions, or festival shopping with budgets and steps linked to Heading Out.'), btn(t('Start a mini-project'), 'prAdd', { cls: 'ac' }))}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Mini projects'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="prAdd" type="button">${icon('plus', 15, 2.3)}${esc(t('Project'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Mini projects'))}</div><div class="cp">${esc(t('Small goals, budgets & step-by-step checklists'))}</div></div>`
      + hero + body,
  };
};

sheets.prForm = (sh) => {
  const ed = sh.id && LF.projectById(sh.id);
  const em = F('prf_em', 'projects');
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit project') : t('New mini-project'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Project name'), input('prf_title', { ph: t('Kitchen painting, Goa trip, School admission…'), enter: 'prSave' }))}
    <div class="fld"><span class="lbl">${esc(t('Icon'))}</span><div class="stripe" style="margin-top:6px">${['projects', 'home', 'flight', 'festivals', 'book', 'upkeep', 'shopping', 'car'].map((x) => `<button type="button" class="chip ${em === x ? 'on' : ''}" data-a="pick" data-k="prf_em" data-v="${x}" style="width:38px;height:36px;padding:0;display:inline-flex;align-items:center;justify-content:center">${svgIcon(x, 16, 2)}</button>`).join('')}</div></div>
    <div class="grid2">${field(t('Target date (optional)'), `<input class="inp" id="f_prf_due" data-f="prf_due" type="date" value="${esc(F('prf_due', ''))}">`)}${field(t('Budget (₹, optional)'), input('prf_bud', { type: 'number', inputmode: 'decimal', ph: '15000' }))}</div>
    <div class="fld"><span class="lbl">${esc(t('Who can see it?'))}</span><div style="margin-top:6px">${seg('prf_sc', [['family', t('All family')], ['me', t('Only me')]], 'family')}</div></div>
    ${field(t('Notes'), input('prf_note'))}
    <div style="margin-top:16px">${btn(ed ? t('Save changes') : t('Create project'), 'prSave', { cls: 'w ac' })}</div>`);
};

sheets.prTask = (sh) => {
  const ms = activeMembers();
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Add project step'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Step / task'), input('prt_txt', { ph: t('Get painter quote, Book tickets…'), enter: 'prTaskSave' }))}
    <div class="grid2">${field(t('Est. cost (₹, optional)'), input('prt_cost', { type: 'number', inputmode: 'decimal', ph: '0' }))}${field(t('Assign to'), select('prt_asg', [['', t('Anyone')], ...ms.map((m) => [m.id, m.name.split(' ')[0]])], ''))}</div>
    <div style="margin-top:16px">${btn(t('Add step'), 'prTaskSave', { cls: 'w ac', d: { id: sh.id } })}</div>`);
};

// =========================================================================
// 2. HABIT TRACKER (#/habits)
// =========================================================================
views.habits = () => {
  const list = LF.habitsList();
  const today = C.todayStr();
  const doneToday = list.filter((h) => LF.habitDoneOn(h.id, today)).length;
  const sick = C.isSickMode();

  const hero = list.length ? progressHeroCard({
    eyebrow: sick ? `${t('Sick Day shield ON — streaks protected')}` : t('Daily rhythm'),
    title: doneToday === list.length ? t('Every habit checked today!') : t('{a} of {b} habits done today', { a: doneToday, b: list.length }),
    subtitle: t('Small daily wins feed softly into your Home Pulse'),
    pct: Math.round((doneToday / Math.max(1, list.length)) * 100),
    badge: `${doneToday}/${list.length}`,
    tone: doneToday === list.length ? 'green' : 'lav',
  }) : '';

  const starters = `<div class="sec"><div class="t2">${esc(t('1-tap starters'))}</div></div>
    <div class="px scroll-x">${LF.HABIT_STARTERS.map(([em, title]) => `<button type="button" class="chip" data-a="hbQuickAdd" data-em="${em}" data-title="${esc(title)}">${em} ${esc(t(title))}</button>`).join('')}</div>`;

  const cards = list.length
    ? `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${list.map((h) => {
        const isDone = LF.habitDoneOn(h.id, today);
        const streak = LF.habitStreak(h.id, today);
        const dots = LF.habitLast7(h.id, today);
        const famUsers = h.scope === 'family' ? LF.habitUsersOn(h.id, today) : [];
        return `<div class="gl card s" style="padding:13px 15px">
          <div class="row2" style="gap:10px">
            <button type="button" class="tick ${isDone ? 'on' : ''}" data-a="hbToggle" data-id="${h.id}">${icon('check', 14, 2.7)}</button>
            <div style="flex:1;min-width:0">
              <div class="t2" style="font-size:15px">${esc('')} ${esc(h.title)}</div>
              <div class="cp" style="font-size:11.5px;margin-top:2px">${esc([streak ? `${streak}d ${t('streak')}` : t('Start streak today'), h.scope === 'family' ? t('Shared family') : t('Personal'), famUsers.length ? `${t('Done')}: ${famUsers.map((u) => firstName(u)).join(', ')}` : ''].filter(Boolean).join(' · '))}</div>
            </div>
            <button class="gb" data-a="hbDel" data-id="${h.id}" type="button" style="width:30px;height:30px">${icon('trash', 14, 2)}</button>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:10px;padding-top:8px;border-top:1px solid var(--hair)">
            ${dots.map((d) => `<span style="flex:1;height:8px;border-radius:999px;background:${d.done ? '#FF5A1F' : d.isToday ? '#FFF1E6' : '#F1F2FA'};${d.isToday ? 'box-shadow:inset 0 0 0 1.5px #FF5A1F' : ''}" title="${d.ds}"></span>`).join('')}
          </div>
        </div>`;
      }).join('')}</div>`
    : `<div class="px" style="margin-top:16px">${empty('star', t('Build calm daily habits'), t('Tap a starter above or create a personal/family habit. Sick Day Mode automatically protects your streaks.'), btn(t('Add habit'), 'hbAdd', { cls: 'ac' }))}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Habits'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="hbAdd" type="button">${icon('plus', 15, 2.3)}${esc(t('Habit'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Habits'))}</div><div class="cp">${esc(t('Gentle personal & family streaks'))}</div></div>`
      + hero + starters + cards,
  };
};

sheets.hbForm = () => {
  const em = F('hbf_em', 'habits');
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('New habit'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Habit'), input('hbf_title', { ph: t('Drink 2L water, 20-min walk…'), enter: 'hbSave' }))}
    <div class="fld"><span class="lbl">${esc(t('Icon'))}</span><div class="stripe" style="margin-top:6px">${['habits', 'walk', 'book', 'phone', 'sun', 'meals', 'clock', 'star', 'pulse', 'projects'].map((x) => `<button type="button" class="chip ${em === x ? 'on' : ''}" data-a="pick" data-k="hbf_em" data-v="${x}" style="width:38px;height:36px;padding:0;display:inline-flex;align-items:center;justify-content:center">${svgIcon(x, 16, 2)}</button>`).join('')}</div></div>
    <div class="fld"><span class="lbl">${esc(t('Scope'))}</span><div style="margin-top:6px">${seg('hbf_sc', [['family', t('Shared family')], ['me', t('Only me')]], 'family')}</div></div>
    <div style="margin-top:16px">${btn(t('Save habit'), 'hbSave', { cls: 'w ac' })}</div>`);
};

// =========================================================================
// 3. MILD FAMILY MICRO-GAMES (#/games) — Wordle, Daily Prompt & Tic-Tac-Toe
// =========================================================================
views.games = () => {
  const tab = F('gm_tab', 'wordle');
  const ds = C.todayStr();
  let body = '';

  if (tab === 'wordle') {
    const ans = LF.dailyWordleAnswer(ds);
    const wdoc = LF.wordleDoc(ds);
    const me = S.me?.id || 'me';
    const my = wdoc.players?.[me] || { guesses: [], status: 'playing' };
    const curDraft = F('gm_w', '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);

    // 6x5 grid
    const rows = [];
    for (let r = 0; r < 6; r++) {
      const g = my.guesses?.[r] || (r === (my.guesses?.length || 0) && my.status === 'playing' ? curDraft : '');
      const scored = my.guesses?.[r] ? LF.scoreWordleGuess(my.guesses[r], ans) : null;
      const cells = [];
      for (let c = 0; c < 5; c++) {
        const ch = g[c] || '';
        const st = scored ? scored[c] : (ch ? 'typing' : '');
        const style = st === 'hit' ? 'background:#FF5A1F;color:#fff'
          : st === 'near' ? 'background:#FF5A1F;color:#fff'
          : st === 'miss' ? 'background:#8E8E93;color:#fff'
          : st === 'typing' ? 'background:#FFF1E6;color:#FF5A1F;box-shadow:inset 0 0 0 2px #FF5A1F'
          : 'background:#F4F4FB;color:#111111';
        cells.push(`<span style="aspect-ratio:1;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:900;${style}">${esc(ch)}</span>`);
      }
      rows.push(`<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:7px">${cells.join('')}</div>`);
    }

    // Compact tap keyboard
    const kbRows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
    const letterState = {};
    for (const g of my.guesses || []) {
      const sc = LF.scoreWordleGuess(g, ans);
      for (let i = 0; i < 5; i++) {
        const ch = g[i], s = sc[i];
        if (s === 'hit' || (s === 'near' && letterState[ch] !== 'hit') || (!letterState[ch])) letterState[ch] = s;
      }
    }
    const kbHtml = my.status === 'playing' ? `<div style="margin-top:12px;display:flex;flex-direction:column;gap:6px">
      ${kbRows.map((kr, rIdx) => `<div style="display:flex;justify-content:center;gap:4px">${rIdx === 2 ? `<button type="button" data-a="gmWSub" class="btn s ac" style="height:36px;padding:0 10px;font-size:11px;border-radius:10px !important">OK</button>` : ''}${kr.split('').map((ch) => {
        const ls = letterState[ch];
        const bg = ls === 'hit' ? '#FF5A1F;color:#fff' : ls === 'near' ? '#FF5A1F;color:#fff' : ls === 'miss' ? '#E5E5E7;color:#5C5C5C' : '#FFFFFF;color:#111111';
        return `<button type="button" data-a="gmWKey" data-k="${ch}" style="flex:1;max-width:32px;height:36px;border:0;border-radius:10px;font-size:13px;font-weight:800;background:${bg};box-shadow:0 2px 6px rgba(28,32,68,.07);cursor:pointer">${ch}</button>`;
      }).join('')}${rIdx === 2 ? `<button type="button" data-a="gmWBack" class="btn s g" style="height:36px;padding:0 10px;font-size:13px;border-radius:10px !important">⌫</button>` : ''}</div>`).join('')}
    </div>` : `<div class="kh-soft-confirm" style="margin:12px 0 0">
      <span>${my.status === 'won' ? `${esc(t('Solved in {n}/6!', { n: my.guesses.length }))}` : `${esc(t('Today’s word was {w}', { w: ans }))}`}</span>
      <button class="btn s ac" data-a="gmWShare" type="button" style="height:32px;padding:0 12px;font-size:12px">${esc(t('Share in Chat'))}</button>
    </div>`;

    const boardPlayers = Object.values(wdoc.players || {});
    const lbHtml = boardPlayers.length ? `<div class="sec"><div class="t2">${esc(t('Family scores today'))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:7px">${boardPlayers.map((pl) => `<div class="gl card s row2" style="padding:10px 14px"><span class="t2" style="font-size:14px">${esc(pl.name)}</span>${pill(pl.status === 'won' ? `${pl.guesses.length}/6 ` : pl.status === 'lost' ? 'X/6' : `${pl.guesses.length}/6…`, pl.status === 'won' ? 'ok' : 'ac')}</div>`).join('')}</div>` : '';

    body = `<div class="gl card" style="margin:12px 22px 0;padding:15px">
      <div class="row2" style="margin-bottom:10px"><div class="lbl">${esc(t('Daily 5-letter family word'))}</div><span class="cp">${esc(C.fmtDate(ds))}</span></div>
      <div style="display:flex;flex-direction:column;gap:7px;max-width:280px;margin:0 auto">${rows.join('')}</div>
      ${kbHtml}
    </div>${lbHtml}`;
  } else if (tab === 'prompt') {
    const q = LF.dailyFamilyPrompt(ds);
    const pdoc = LF.promptDoc(ds);
    const answers = Object.values(pdoc.answers || {}).sort((a, b) => (b.at || 0) - (a.at || 0));
    const myAns = pdoc.answers?.[S.me?.id]?.text || '';
    body = `<div class="kh-hero kh-hero-lav" style="margin-top:12px">
        <div class="lbl">${esc(t('Today’s family question'))}</div>
        <div class="t1" style="font-size:19px;margin-top:4px;line-height:1.3">${esc(t(q))}</div>
        <div class="row" style="gap:8px;margin-top:12px">
          <div style="flex:1">${input('gm_ans', { def: myAns, ph: t('Write your 1-line answer…'), enter: 'gmPromptSave' })}</div>
          <button class="btn s ac" data-a="gmPromptSave" type="button" style="height:40px;padding:0 14px">${esc(t('Post'))}</button>
        </div>
      </div>
      <div class="sec"><div class="t2">${esc(t('Family answers ({n})', { n: answers.length }))}</div>${answers.length ? `<button class="btn s g" data-a="gmPromptShare" type="button" style="height:29px;padding:0 11px;font-size:11.5px">${esc(t('Share to Chat'))}</button>` : ''}</div>
      <div class="px" style="display:flex;flex-direction:column;gap:9px">${answers.length ? answers.map((a) => `<div class="gl card s" style="padding:12px 15px"><div class="cp" style="font-weight:800;color:#FF5A1F;font-size:12px">${esc(a.name)}</div><div class="t2" style="font-size:14.5px;margin-top:3px">${esc(a.text)}</div></div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('Be the first to answer today’s prompt!'))}</div></div>`}</div>`;
  } else {
    const ttt = LF.tttDoc();
    const vsBot = !!F('gm_bot', false);
    const statusTxt = ttt.winner === 'DRAW' ? t('It’s a draw!') : ttt.winner ? t('{w} wins!', { w: ttt.winner }) : t('Turn: {x}', { x: ttt.turn || 'X' });
    body = `<div class="gl card" style="margin:12px 22px 0;padding:16px">
      <div class="row2" style="margin-bottom:12px">
        <div><div class="lbl">⭕ ${esc(t('Family Tic-Tac-Toe'))}</div><div class="t2" style="font-size:16px;margin-top:2px">${esc(statusTxt)}</div></div>
        <div class="row" style="gap:6px">
          <button class="chip ${vsBot ? 'on' : ''}" data-a="gmTttBot" type="button" style="height:29px;padding:0 10px;font-size:11.5px">${vsBot ? 'Bot ON' : '‍‍Family'}</button>
          <button class="btn s g" data-a="gmTttReset" type="button" style="height:29px;padding:0 10px;font-size:11.5px">${esc(t('New'))}</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:250px;margin:0 auto">
        ${(ttt.board || Array(9).fill('')).map((v, i) => `<button type="button" data-a="gmTttMove" data-i="${i}" style="aspect-ratio:1;border:0;border-radius:18px;font-size:32px;font-weight:900;background:${v === 'X' ? '#FFF1E6' : v === 'O' ? '#FFF1E6' : '#F4F4FB'};color:${v === 'X' ? '#FF5A1F' : '#111111'};cursor:pointer">${esc(v)}</button>`).join('')}
      </div>
    </div>`;
  }

  return {
    variant: 'care', nav: 'k', title: t('Family games'), keepScroll: true,
    html: backBar(t('Care'), '', 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Family games'))}</div><div class="cp">${esc(t('1-minute async games everyone can play anytime'))}</div></div>`
      + `<div class="px" style="margin-top:12px">${seg('gm_tab', [['wordle', t('Daily Word')], ['prompt', t('Daily Prompt')], ['ttt', t('Tic-Tac-Toe')]], 'wordle')}</div>`
      + body,
  };
};

// =========================================================================
// 4. SHARED FAMILY CALENDAR + CONFLICT DETECTOR (#/calendar)
// =========================================================================
views.calendar = () => {
  const ym = F('cal_ym', C.ymOf(C.todayStr()));
  const selDay = F('cal_day', C.todayStr().slice(0, 7) === ym ? C.todayStr() : `${ym}-01`);
  const { byDay, conflicts } = LF.calendarEventsForMonth(ym);
  const [yy, mm] = ym.split('-').map(Number);
  const firstDow = new Date(yy, mm - 1, 1).getDay();
  const dim = C.ymDays(ym);
  const today = C.todayStr();
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(yy, mm - 1, 15));

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push('<div></div>');
  for (let d = 1; d <= dim; d++) {
    const ds = `${ym}-${String(d).padStart(2, '0')}`;
    const evs = byDay[ds] || [];
    const isSel = ds === selDay;
    const isTod = ds === today;
    const busy = evs.length >= 3;
    cells.push(`<button type="button" data-a="pick" data-k="cal_day" data-v="${ds}" class="cald ${isTod ? 'tod' : ''} ${busy ? 'mg' : evs.length ? 'ok' : ''}" style="height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;${isSel ? 'background:#FF5A1F !important;color:#fff !important' : ''}">
      <span style="font-size:13px">${d}</span>
      ${evs.length ? `<span style="font-size:9px;opacity:.85">${'•'.repeat(Math.min(3, evs.length))}</span>` : ''}
    </button>`);
  }

  const dayEvents = byDay[selDay] || [];
  const conflictCard = conflicts.length
    ? `<div class="kh-soft-warn-card"><div class="lbl" style="color:#111111">${esc(t('Busy / conflicting days ({n})', { n: conflicts.length }))}</div><div class="stripe" style="margin-top:8px">${conflicts.slice(0, 5).map((cf) => `<button type="button" class="chip" data-a="pick" data-k="cal_day" data-v="${cf.ds}" style="height:29px;padding:0 10px;font-size:11.5px">${esc(C.fmtDate(cf.ds))} · ${esc(cf.reason)}</button>`).join('')}</div></div>`
    : `<div class="kh-soft-confirm"><span>✓ ${esc(t('No schedule clashes this month'))}</span></div>`;

  return {
    variant: 'care', nav: 'k', title: t('Family calendar'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="smartAddOpen" type="button">${icon('plus', 15, 2.3)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Family calendar'))}</div><div class="cp">${esc(t('Bills, doctors, pets, baby, journeys, projects & birthdays together'))}</div></div>`
      + conflictCard
      + `<div class="gl card" style="margin:12px 22px 0;padding:14px">
          <div class="row2" style="margin-bottom:10px">
            <button class="gb" data-a="calStep" data-d="-1" type="button" style="width:32px;height:32px">‹</button>
            <div class="t2" style="font-size:15.5px">${esc(monthLabel)}</div>
            <button class="gb" data-a="calStep" data-d="1" type="button" style="width:32px;height:32px">›</button>
          </div>
          <div class="cal7" style="display:grid;grid-template-columns:repeat(7,1fr);text-align:center;margin-bottom:6px">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w) => `<span class="calh">${w}</span>`).join('')}</div>
          <div class="cal7" style="display:grid;grid-template-columns:repeat(7,1fr)">${cells.join('')}</div>
        </div>`
      + `<div class="sec"><div class="t2">${esc(C.fmtDate(selDay))}</div><span class="cp">${dayEvents.length} ${esc(t('events'))}</span></div>`
      + `<div class="px" style="display:flex;flex-direction:column;gap:8px">${dayEvents.length ? dayEvents.map((e) => `<button type="button" data-a="goto" data-to="${e.to}" class="gl card s row2" style="padding:12px 14px;text-align:left"><div class="row" style="gap:10px;min-width:0;flex:1"><span class="ib" style="width:30px;height:30px;border-radius:10px">${svgIcon(e.ic || 'calendar', 15, 2)}</span><div style="min-width:0"><div class="t2" style="font-size:14.5px">${esc(e.title)}</div><div class="cp" style="font-size:12px">${esc(e.sub)}</div></div></div>${icon('chev', 16, 2)}</button>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('Nothing scheduled on this day.'))}</div></div>`}</div>`,
  };
};

// =========================================================================
// ACTIONS FOR PROJECTS, HABITS, GAMES & CALENDAR
// =========================================================================
Object.assign(A, {
  // Projects
  prAdd: () => { resetF({ ...S.ui.f, prf_title: '', prf_em: 'projects', prf_due: '', prf_bud: '', prf_sc: 'family', prf_note: '' }); openSheet('prForm'); },
  prEdit: (d) => {
    const p = LF.projectById(d.id); if (!p) return;
    resetF({ ...S.ui.f, prf_title: p.title, prf_em: '', prf_due: p.due || '', prf_bud: p.budget != null ? String(p.budget) : '', prf_sc: p.scope || 'family', prf_note: p.note || '' });
    openSheet('prForm', { id: p.id });
  },
  prSave: async () => {
    const title = F('prf_title', '').trim();
    if (!title) { toast(t('Enter a project name')); return; }
    const id = S.ui.sheet?.id || null;
    closeSheet();
    await LF.saveProject(id, { title, emoji: F('prf_em', 'projects'), due: F('prf_due', ''), budget: F('prf_bud', ''), scope: F('prf_sc', 'family'), note: F('prf_note', '') });
    toast(t('Project saved'));
  },
  prDel: async (d) => {
    const snap = LF.projectById(d.id);
    await C.delCare(d.id);
    if (snap) undoToast(t('Project deleted'), () => LF.saveProject(snap.id, snap));
    else toast(t('Deleted'));
  },
  prTaskOpen: (d) => { resetF({ ...S.ui.f, prt_txt: '', prt_cost: '', prt_asg: '' }); openSheet('prTask', { id: d.id }); },
  prTaskSave: async (d) => {
    const text = F('prt_txt', '').trim();
    if (!text) return;
    closeSheet();
    await LF.addProjectTask(d.id, { text, cost: F('prt_cost', ''), assignedTo: F('prt_asg', '') });
    toast(t('Step added'));
  },
  prTaskTog: async (d) => {
    const on = await LF.toggleProjectTask(d.pid, d.tid);
    if (on) undoToast(t('Step completed'), () => LF.toggleProjectTask(d.pid, d.tid));
  },
  prTaskDel: async (d) => { await LF.deleteProjectTask(d.pid, d.tid); toast(t('Step removed')); },
  prToOut: async (d) => {
    const eid = await LF.projectTaskToOuting(d.pid, d.tid);
    if (eid) undoToast(t('Added to Heading Out!'), () => C.delCare(eid));
  },
  prToSpend: async (d) => {
    const gid = await LF.projectTaskToSpend(d.pid, d.tid);
    if (gid) undoToast(t('Logged to Monthly Spend!'), () => C.delCare(gid));
  },

  // Habits
  hbAdd: () => { resetF({ ...S.ui.f, hbf_title: '', hbf_em: 'habits', hbf_sc: 'family' }); openSheet('hbForm'); },
  hbQuickAdd: async (d) => {
    const id = await LF.saveHabit(null, { title: d.title, emoji: d.em || '', scope: 'family' });
    undoToast(t('Habit added'), () => C.delCare(id));
  },
  hbSave: async () => {
    const title = F('hbf_title', '').trim();
    if (!title) return;
    closeSheet();
    await LF.saveHabit(null, { title, emoji: F('hbf_em', 'habits'), scope: F('hbf_sc', 'family') });
    toast(t('Habit saved'));
  },
  hbToggle: async (d) => {
    const on = await LF.toggleHabitToday(d.id);
    if (on) undoToast(t('Nice! Habit logged'), () => LF.toggleHabitToday(d.id));
  },
  hbDel: async (d) => {
    const snap = LF.habitById(d.id);
    await C.delCare(d.id);
    if (snap) undoToast(t('Habit deleted'), () => LF.saveHabit(snap.id, snap));
  },

  // Games
  gmWKey: (d) => { const cur = F('gm_w', ''); if (cur.length < 5) { setF('gm_w', cur + d.k); emit(); } },
  gmWBack: () => { const cur = F('gm_w', ''); if (cur.length) { setF('gm_w', cur.slice(0, -1)); emit(); } },
  gmWSub: async () => {
    const cur = F('gm_w', '');
    if (cur.length !== 5) { toast(t('Enter 5 letters')); return; }
    setF('gm_w', '');
    try { await LF.submitWordleGuess(cur); emit(); } catch (e) { toast(e.message); }
  },
  gmWShare: async () => {
    const txt = LF.wordleShareGrid();
    if (!txt) return;
    await sendMsg({ k: 'text', t: txt }).catch(() => {});
    toast(t('Shared score to Family Chat!'));
  },
  gmPromptSave: async () => {
    const txt = F('gm_ans', '').trim();
    if (!txt) return;
    await LF.submitFamilyPromptAnswer(txt);
    toast(t('Answer posted!'));
  },
  gmPromptShare: async () => {
    const ds = C.todayStr(), q = LF.dailyFamilyPrompt(ds);
    const ans = Object.values(LF.promptDoc(ds).answers || {}).map((a) => `• ${a.name}: ${a.text}`).join('\n');
    await sendMsg({ k: 'text', t: `${q}\n${ans}` }).catch(() => {});
    toast(t('Shared answers to Family Chat!'));
  },
  gmTttBot: () => { setF('gm_bot', !F('gm_bot', false)); emit(); },
  gmTttMove: async (d) => { await LF.playTttMove(parseInt(d.i, 10), !!F('gm_bot', false)); },
  gmTttReset: async () => { await LF.resetTtt(); toast(t('Fresh board!')); },

  // Calendar
  calStep: (d) => {
    const ym = C.ymAdd(F('cal_ym', C.ymOf(C.todayStr())), parseInt(d.d || '1', 10));
    setF('cal_ym', ym);
    setF('cal_day', `${ym}-01`);
    emit();
  },
});
