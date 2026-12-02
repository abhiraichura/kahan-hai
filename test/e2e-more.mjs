// Part 2 of the end-to-end run (loaded by e2e.mjs): reminders, chat, memories, plans, location, privacy, new phone.
const { asha, ravi, A, R, shot, ok, step, wait, S, sql, user, signUp, BASE, browser, writeFileSync } = globalThis.T;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
const to = (p, h) => p.goto(BASE + '/#/' + h);
const loc = (ms) => { const d = new Date(ms), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
const ashaId = await S(R, () => window.__S.members.find((m) => m.name === 'Asha').id);
const raviId = await S(A, () => window.__S.members.find((m) => m.name === 'Ravi').id);
const reload = async (p, h = 'home') => { await p.reload(); await p.waitForSelector('.k'); await to(p, h); await wait(500); };
const tick = (ms) => fetch(BASE + '/api/dev/tick', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ now: Date.now() + ms }) }).then((r) => r.json());

// ---------- reminders
step('Ravi reminds Asha to drink water');
await to(R, 'remind/' + ashaId); await R.waitForSelector('#f_r_text');
await R.click('[data-a=pickTpl][data-k=water]'); await wait(300);
ok((await R.inputValue('#f_r_text')).toLowerCase().includes('water'), 'the water template fills in the words');
await R.fill('#f_r_at', loc(Date.now())); await shot(R, '11-remind'); await R.click('[data-a=sendRem]'); await R.waitForSelector('.toast');
const tk = await tick(0); console.log('  tick', JSON.stringify(tk).slice(0, 160));
await reload(A); await A.waitForSelector('#f_q'); await wait(900);
ok(await A.$('[data-a=ack]') !== null, 'Asha sees the reminder with a Done button'); await shot(A, '12-asha-attention');
await A.click('[data-a=ack]'); await wait(700);
await reload(R, 'family'); await R.waitForSelector('.pcard'); await wait(600);
ok((await R.textContent('body')).includes('Done'), 'Ravi sees that Asha tapped Done'); await shot(R, '13-family-note');

// ---------- chat
step('Chat');
await to(R, 'chat'); await R.waitForSelector('#f_c_text'); await to(A, 'chat'); await A.waitForSelector('#f_c_text');
await R.fill('#f_c_text', 'Hello family'); await R.press('#f_c_text', 'Enter');
await A.waitForSelector('.bub >> text=Hello family'); ok(true, 'Asha received the message live');
await A.fill('#f_c_text', 'Namaste Ravi'); await A.press('#f_c_text', 'Enter'); await R.waitForSelector('.bub >> text=Namaste Ravi'); ok(true, 'Ravi received the reply live');
console.log('  dbg', JSON.stringify(await R.evaluate(() => [window.__S.ui.f.c_text, window.__S.ui.f.c_prev, document.querySelector('#f_c_text')?.value, window.__S.msgs.length]))); await R.click('[data-a=recStart]'); await wait(1600); await R.click('[data-a=recSend]');
await A.waitForSelector('.vnote', { timeout: 15000 }); ok(true, 'a voice note arrived');
await A.screenshot({ path: SHOTS + 'pic.png', clip: { x: 0, y: 0, width: 360, height: 240 } });
const fc = R.waitForEvent('filechooser'); await R.click('[data-a=sendPhoto]'); await (await fc).setFiles(SHOTS + 'pic.png');
await A.waitForSelector('.bub img.photo', { timeout: 15000 }); await wait(800);
ok(await A.$eval('.bub img.photo', (i) => i.complete && i.naturalWidth > 0), 'a photo arrived and opened');
await R.click('[data-a=openPoll]'); await R.waitForSelector('#f_p_q'); await R.fill('#f_p_q', 'Dinner tonight?'); await R.fill('#f_p_1', 'Biryani'); await R.fill('#f_p_2', 'Dosa'); await R.click('[data-a=sendPoll]');
await A.waitForSelector('[data-a=vote]'); await A.click('[data-a=vote][data-i="1"]'); await wait(800);
ok((await A.textContent('.opt >> nth=1')).includes('1'), 'a vote is counted'); await shot(A, '14-chat');

// ---------- memory
step('Memory Bank');
await to(A, 'memory'); await A.waitForSelector('[data-a=openMem]'); await shot(A, '15-memory-empty');
await A.click('[data-a=openMem]'); await A.waitForSelector('#f_m_title');
await A.fill('#f_m_title', 'Cafe Mocha'); await A.fill('#f_m_area', 'Indiranagar'); await A.fill('#f_m_dishes', 'Peri-peri fries');
await A.fill('#f_m_plan', loc(Date.now() - 3 * 3600e3)); await shot(A, '16-memory-add'); await A.click('[data-a=saveMem]');
await A.waitForSelector('.h1 >> text=Cafe Mocha'); await shot(A, '17-memory-place');
await to(A, 'memory'); await A.waitForSelector('[data-a=went]'); await shot(A, '18-did-you-go');
ok(true, 'the “Did you go?” card shows for a visit that has passed');
await A.click('[data-a=went]'); await A.waitForSelector('#f_w_dishes'); await A.fill('#f_w_dishes', 'Cold coffee'); await A.click('[data-a=saveWent]'); await wait(600);
await A.click('[data-a=memType][data-type=place]'); await A.waitForSelector('[data-a=mem]'); await A.click('[data-a=mem]'); await A.waitForSelector('.h1 >> text=Cafe Mocha');
ok((await A.textContent('body')).includes('You went'), 'the visit is marked as gone'); ok((await A.textContent('body')).includes('Cold coffee'), 'the new dish is remembered');
await A.click('[data-a=openMem][data-type=person]'); await A.waitForSelector('#f_m_title'); await A.fill('#f_m_title', 'Rohit'); await A.fill('#f_m_role', 'Manager'); await A.click('[data-a=saveMem]');
await A.waitForSelector('.h1 >> text=Rohit'); await A.goBack(); await A.waitForSelector('.h1 >> text=Cafe Mocha'); await wait(300);
ok((await A.textContent('body')).includes('Rohit'), 'the manager is listed under the place'); await shot(A, '19-place-people');
// an invite to a plan the family can say yes to
await to(A, 'memory'); await A.click('[data-a=openMem]'); await A.waitForSelector('#f_m_title'); await A.fill('#f_m_title', 'Blue Tokai'); await A.fill('#f_m_plan', loc(Date.now() + 26 * 3600e3)); await A.click('[data-a=saveMem]'); await A.waitForSelector('.h1 >> text=Blue Tokai');
await reload(R); await R.waitForSelector('[data-a=rsvp]', { timeout: 15000 }); await shot(R, '20-needs-yes');
await R.click('[data-a=rsvp][data-v=in]'); await wait(900);
await reload(A, 'memory'); await A.click('[data-a=memType][data-type=place]'); await A.waitForSelector('[data-a=mem]'); await A.locator('[data-a=mem]', { hasText: 'Blue Tokai' }).click(); await A.waitForSelector('.h1 >> text=Blue Tokai'); await wait(600);
ok((await A.textContent('body')).includes('Ravi: In'), 'Asha sees Ravi is in');
// private lent item stays private
await to(A, 'memory'); await A.click('[data-a=openMem]'); await A.waitForSelector('#f_m_title'); await A.click('[data-a=pick][data-k=m_type][data-v=lent]'); await A.fill('#f_m_title', 'Drill machine'); await A.fill('#f_m_to', 'Sharma uncle'); await A.click('[data-a=saveMem]'); await A.waitForSelector('.h1 >> text=Drill machine');
await to(R, 'memory'); await R.waitForSelector('[data-a=memType]'); await to(R, 'memory/lent'); await wait(500);
ok(!(await R.textContent('body')).includes('Drill machine'), 'a private memory is not visible to the family'); ok((await R.textContent('body')).length > 0, 'ok');
await to(R, 'memory'); await R.fill('#f_mq', 'Rohit'); await wait(400); ok((await R.textContent('body')).includes('Rohit'), 'Ravi can ask the Memory Bank about the manager');

// ---------- plans
step('Plans');
await to(A, 'plans'); await A.waitForSelector('.dial, svg'); await shot(A, '21-plans');
await to(R, 'plans'); await wait(500); ok((await R.textContent('body')).includes('Only the owner'), 'only the owner can change the plan');
await A.click('[data-a=openRooms]').catch(async () => { await to(A, 'home'); await A.waitForSelector('[data-a=openRooms]'); await A.click('[data-a=openRooms]'); });
await A.waitForSelector('#f_r_name'); await A.fill('#f_r_name', 'Gym'); await A.click('[data-a=addCustom]'); await A.waitForSelector('text=This is part of Plus'); ok(true, 'a custom room asks for Plus'); await shot(A, '22-upsell');
await A.click('[data-a=goto][data-to=plans]'); await A.waitForSelector('[data-a=trial]'); await A.click('[data-a=trial]'); await A.waitForSelector('text=Plus until'); ok(true, 'the 14-day trial turns Plus on'); await shot(A, '23-plus');
await to(A, 'home'); await A.waitForSelector('[data-a=openRooms]'); await A.click('[data-a=openRooms]'); await A.waitForSelector('#f_r_name'); await A.fill('#f_r_name', 'Gym'); await A.click('[data-a=addCustom]'); await wait(800);
ok(await A.$('text=Gym') !== null, 'with Plus the custom room is added'); await A.keyboard.press('Escape'); 

// ---------- location
step('Location');
for (const [u, pg] of [[asha, A], [ravi, R]]) { await to(pg, 'family'); await pg.waitForSelector('[data-a=flipShare]'); await pg.click('[data-a=flipShare]'); await pg.waitForSelector('[data-a=shareYes]'); await pg.click('[data-a=shareYes]'); }
await A.waitForSelector('[data-a=setHere][data-kind=home]'); await A.click('[data-a=setHere][data-kind=home]'); await wait(800);
await to(R, 'family'); await wait(2500);
const liveN = await S(R, () => [...window.__S.live.keys()].length); ok(liveN >= 1, 'Ravi sees where Asha is'); await shot(R, '24-family'); await shot(A, '25-family-asha');

// ---------- what the server holds
step('What the server can see');
const dump = sql("select 1").length && (await import('node:child_process')).execSync(`python3 -c "import sqlite3;c=sqlite3.connect('${process.env.D1_FILE || (await import('node:child_process')).execSync('ls -S .state/v3/d1/miniflare-D1DatabaseObject/*.sqlite | head -1').toString().trim()}');print('\\n'.join(c.iterdump()))"`, { maxBuffer: 1 << 28 }).toString();
for (const needle of ['Passport', 'BP tablets', 'Cafe Mocha', 'Rohit', 'Hello family', 'Dinner tonight', 'Drill machine', 'Sharma Niwas', asha.phone, ravi.phone, asha.code]) ok(!dump.includes(needle), `the database never contains “${needle}”`);
const hint = sql("select kind||' '||aud||' '||coalesce(meta,'') from records where kind='reminder' limit 1"); console.log('  a reminder row shows only:', hint.trim().slice(0, 140));

// ---------- reload, persistence and a new phone
step('Reload and a new phone');
await reload(R); await R.fill('#f_q', 'passport'); await R.waitForSelector('.thing'); ok(true, 'after a reload Ravi still has his keys and can open things');
const fresh = await user(ravi.phone, 'Ravi'); const F = fresh.p;
await F.goto(BASE + '/'); await F.waitForSelector('#f_phone'); await F.fill('#f_phone', '+91 ' + ravi.phone); await F.click('[data-a=sendCode]'); await F.waitForSelector('[data-a=fillCode]'); await F.click('[data-a=fillCode]'); await F.click('[data-a=checkCode]');
await F.waitForSelector('#f_rcode'); await shot(F, '26-unlock'); await F.fill('#f_rcode', ravi.code); await F.click('[data-a=doUnlock]');
await F.waitForSelector('#f_q', { timeout: 20000 }); await F.fill('#f_q', 'passport'); await F.waitForSelector('.thing'); ok(true, 'on a new phone, the recovery code opens everything again');
await fresh.ctx.close();

// ---------- Hindi
step('Hindi');
await to(A, 'settings'); await A.waitForSelector('[data-a=setLang][data-v=hi], [data-a=pick][data-v=hi]'); await A.click('[data-v=hi]'); await wait(400);
ok((await A.textContent('body')).includes('सेटिंग'), 'settings turns into Hindi'); await shot(A, '29-settings-hi');
await to(A, 'home'); await A.waitForSelector('#f_q'); await wait(400); ok((await A.textContent('.h1')).includes('नमस्ते'), 'home greets in Hindi'); await shot(A, '30-home-hi');
await to(A, 'memory'); await wait(500); await shot(A, '31-memory-hi'); await to(A, 'family'); await wait(500); await shot(A, '32-family-hi'); await to(A, 'chat'); await wait(500); await shot(A, '33-chat-hi');
await A.fill('#f_q', '').catch(() => {}); await to(A, 'home'); await A.fill('#f_q', 'पासपोर्ट'); await wait(500); ok((await A.textContent('body')).includes('Passport'), 'a Hindi word finds the passport'); await A.fill('#f_q', '');
await to(A, 'settings'); await A.click('[data-v=en]'); await wait(300);

// ---------- elder mode and removal
step('Elder mode and removal');
await to(A, 'settings'); await A.waitForSelector('[data-a=pref][data-k=elder]'); await shot(A, '27-settings'); await A.click('[data-a=pref][data-k=elder]'); await wait(300);
ok(await A.evaluate(() => document.documentElement.classList.contains('elder')), 'bigger text mode switches on'); await shot(A, '28-elder'); await A.click('[data-a=pref][data-k=elder]');
await to(A, 'invite'); await A.waitForSelector('[data-a=member]'); await A.click(`[data-a=member][data-id="${raviId}"]`); await A.waitForSelector('[data-a=askRemove]'); await A.click('[data-a=askRemove]'); await A.click('[data-a=doRemove]'); await wait(1500);
await R.reload(); await wait(2500); ok(await R.$('#f_hname') !== null || (await R.textContent('body')).includes('Set up your home'), 'a removed member loses access');
