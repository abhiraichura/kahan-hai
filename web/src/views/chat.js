// Family chat: only the people in this home can read it. Text, photos, voice notes, polls.
import { S, emit, toast, sendMsg, wsSend, loadMessages, putBlob, blobUrl, memberById, firstName, nameOf, colorOf, activeMembers } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, icon, openSheet, closeSheet, sheetFrame, avById, memberAv, backBar, field, input } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clock, relDay, startOfDay, fmtDur } from '../util.js';
import { shrinkImage, pickFile, startRecording } from '../media.js';
import * as D from '../data.js';

let audio = null, rec = null, recTimer = null;
const bars = (id) => { let h = 0; for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0; return Array.from({ length: 22 }, (_, i) => 6 + ((h >> (i % 24)) & 15) + (i % 3) * 2); };
const tally = (poll) => {
  const by = new Map();
  for (const m of S.msgs) if (m.d?.k === 'vote' && m.d.p === poll.id) by.set(m.u, m.d.i);
  const counts = poll.d.o.map(() => 0); for (const i of by.values()) if (counts[i] != null) counts[i]++;
  return { counts, mine: by.get(S.me.id), total: by.size };
};
function bubble(m, prev) {
  const mine = m.u === S.me.id, d = m.d || {}, who = !mine && (!prev || prev.u !== m.u || prev.kind === 'sep') ? `<div class="cp" style="margin:6px 8px 2px;align-self:flex-start;font-weight:600">${esc(firstName(m.u))}</div>` : '';
  let body = '';
  if (d.k === 'text') body = `<span style="white-space:pre-wrap;word-break:break-word">${esc(d.t)}</span>`;
  else if (d.k === 'photo') body = `<img class="photo" data-blob="${d.b}" data-aud="home" alt="${esc(t('Photo'))}" style="width:220px;max-width:100%;border-radius:16px;aspect-ratio:4/3">`;
  else if (d.k === 'voice') body = `<div class="vnote"><button class="pl" data-a="play" data-id="${d.b}" data-m="${esc(d.m || 'audio/webm')}" aria-label="${esc(t('Play'))}" type="button" style="border:0">${icon(S.ui.playing === d.b ? 'stop' : 'play', 16, 2.2)}</button><div class="wave">${bars(d.b).map((h) => `<i style="height:${h}px"></i>`).join('')}</div><span class="cp">${esc(fmtDur(d.s || 0))}</span></div>`;
  else if (d.k === 'poll') {
    const { counts, mine: mv, total } = tally(m);
    body = `<div class="t2" style="margin-bottom:8px">${esc(d.q)}</div><div style="display:flex;flex-direction:column;gap:6px;min-width:210px">${d.o.map((o, i) => `<button class="opt" data-a="vote" data-id="${m.id}" data-i="${i}" type="button"><span class="fill" style="width:${total ? Math.round(counts[i] / total * 100) : 0}%"></span><span style="flex:1;font-weight:600">${esc(o)}</span>${mv === i ? icon('check', 16, 2.6) : ''}<span class="cp">${counts[i]}</span></button>`).join('')}</div><div class="cp" style="margin-top:6px">${esc(total === 1 ? t('1 vote') : t('{n} votes', { n: total }))}</div>`;
  } else body = `<span class="cp">${esc(t('This message cannot be opened on this phone.'))}</span>`;
  return `${who}<div class="bub ${mine ? 'me' : 'gl'}" style="${m.pending ? 'opacity:.6;' : ''}${d.k === 'photo' ? 'padding:6px' : ''}" ${mine ? `data-a="msgMenu" data-id="${m.id}"` : ''}>${body}<div class="cp" style="font-size:11px;margin-top:3px;text-align:${mine ? 'right' : 'left'};opacity:.8">${esc(clock(m.ts))}</div></div>`;
}
views.chat = () => {
  const first = !S.ui.inChat; S.ui.inChat = true;
  const stream = S.msgs.filter((m) => m.d?.k !== 'vote').map((m) => ({ ts: m.ts, kind: 'msg', m }));
  for (const r of D.reminders()) { if (r.id.startsWith('exp_') || r.to === r.owner || (r.owner !== S.me.id && r.to !== S.me.id) || Date.now() - (r.created || 0) > 7 * 864e5) continue; stream.push({ ts: r.created || r.updated, kind: 'rem', r }); }
  stream.sort((a, b) => a.ts - b.ts);
  let html = '', day = '', prev = null;
  for (const it of stream) {
    const dk = startOfDay(it.ts);
    if (dk !== day) { day = dk; html += `<div class="cp" style="text-align:center;margin:14px 0 6px;font-weight:600">${esc(relDay(it.ts))}</div>`; prev = { kind: 'sep' }; }
    if (it.kind === 'msg') { html += bubble(it.m, prev); prev = { kind: 'msg', u: it.m.u }; }
    else { const r = it.r, ack = D.ackOf(r); html += `<div class="gl card s" style="align-self:center;width:92%;margin:6px 0"><div class="row" style="gap:10px"><span class="ib" style="width:36px;height:36px;border-radius:12px">${icon(r.d.tpl === 'medicine' ? 'pill' : r.d.tpl === 'water' ? 'drop' : 'bell', 18, 2)}</span><div style="min-width:0;flex:1"><div class="cp">${esc(r.owner === S.me.id ? t('You asked {n}', { n: firstName(r.to) }) : t('{n} asked you', { n: firstName(r.owner) }))}</div><div class="t2">${esc(r.d.text)}</div></div>${ack ? `<span class="pill ac">${icon('check', 13, 2.4)}${esc(clock(ack))}</span>` : r.firedAt ? `<span class="pill mg">${esc(t('Waiting'))}</span>` : `<span class="pill">${esc(r.due ? clock(r.due) : '')}</span>`}</div><div class="cp" style="margin-top:6px;font-size:12px">${icon('lockc', 12, 2)} ${esc(t('Only you two see this'))}</div></div>`; prev = { kind: 'sep' }; }
  }
  const online = activeMembers().filter((m) => S.online.has(m.id) && m.id !== S.me.id);
  const recording = !!S.ui.rec, txt = F('c_text', '');
  const bar = recording
    ? `<div class="bar gl"><span class="dotg" style="background:#F0556B"></span><span class="mono" style="flex:1;color:var(--ink)">${esc(fmtDur((Date.now() - S.ui.rec.t0) / 1000))}</span><button class="btn s g" data-a="recCancel" type="button">${esc(t('Cancel'))}</button><button class="sd" data-a="recSend" aria-label="${esc(t('Send voice note'))}" type="button">${icon('send', 18, 2)}</button></div>`
    : `<div class="bar gl"><input id="f_c_text" data-f="c_text" data-enter="sendText" data-live="typing" value="${esc(txt)}" placeholder="${esc(t('Message your family'))}" autocomplete="off" enterkeyhint="send"><button data-a="sendPhoto" aria-label="${esc(t('Send a photo'))}" type="button" style="width:36px;height:36px;border:0;color:var(--ink2);display:flex;align-items:center;justify-content:center">${icon('cam', 21, 1.9)}</button><button data-a="openPoll" aria-label="${esc(t('Ask the family to vote'))}" type="button" style="width:36px;height:36px;border:0;color:var(--ink2);display:flex;align-items:center;justify-content:center">${icon('poll', 21, 1.9)}</button>${txt.trim() ? `<button class="sd" data-a="sendText" aria-label="${esc(t('Send'))}" type="button">${icon('send', 18, 2)}</button>` : `<button class="sd" data-a="recStart" aria-label="${esc(t('Record a voice note'))}" type="button">${icon('mic', 19, 2)}</button>`}</div>`;
  return {
    variant: 'fam', nav: 'c', title: t('Chat'), toBottom: first || S.ui.chatN !== S.msgs.length,
    html: `<div class="tr"><div><div class="h1 s">${esc(t('Chat'))}</div><div class="cp" style="margin-top:4px;display:flex;align-items:center;gap:6px">${icon('lockc', 14, 2)}${esc(t('Only people in this home can read this'))}</div></div><div class="stk-wrap">${online.length ? `<span class="cp" style="display:flex;align-items:center;gap:6px"><i class="dotg"></i>${esc(online.map((m) => m.name.split(' ')[0]).slice(0, 2).join(', '))}</span>` : ''}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:6px;padding-top:10px;padding-bottom:70px">${S.moreMsgs ? `<button class="btn s g" data-a="olderMsgs" type="button" style="align-self:center">${esc(t('Earlier messages'))}</button>` : ''}${html || `<div style="text-align:center;padding:50px 20px"><div class="ib" style="margin:0 auto 14px;width:60px;height:60px;border-radius:20px">${icon('chat', 26, 1.8)}</div><div class="t1">${esc(t('Say hello'))}</div><div class="sub">${esc(t('Messages, photos and voice notes stay inside your family.'))}</div></div>`}</div>`,
    after: bar,
    mounted: (el) => {
      S.ui.chatN = S.msgs.length;
      el.querySelectorAll('img[data-blob]').forEach(async (im) => { try { im.src = await blobUrl(im.dataset.blob, im.dataset.aud); } catch { im.alt = t('Photo could not be opened'); } });
    },
  };
};
Object.assign(A, {
  typing: (d, e, x) => { const had = !!(S.ui.f.c_prev || '').trim(), has = !!x.value.trim(); S.ui.f.c_prev = x.value; if (had !== has) emit(); },
  sendText: async () => { const v = F('c_text', '').trim(); if (!v) return; setF('c_text', ''); S.ui.f.c_prev = ''; try { await sendMsg({ k: 'text', t: v.slice(0, 2000) }); } catch (e) { setF('c_text', v); toast(e.message); } emit(); },
  olderMsgs: () => loadMessages(S.msgs[0]?.ts),
  sendPhoto: async () => {
    const f = await pickFile('image/*'); if (!f) return;
    try { toast(t('Sending the photo…'), 1500); const b = await putBlob(await shrinkImage(f), 'home'); await sendMsg({ k: 'photo', b }); } catch (e) { toast(e.message); }
  },
  recStart: async () => {
    try { rec = await startRecording(); } catch (e) { toast(e.message); return; }
    S.ui.rec = { t0: Date.now() }; clearInterval(recTimer); recTimer = setInterval(() => { if (!S.ui.rec) clearInterval(recTimer); else emit(); }, 500); emit();
  },
  recCancel: () => { rec?.cancel(); rec = null; S.ui.rec = null; emit(); },
  recSend: async () => {
    const r = rec; rec = null; S.ui.rec = null; emit(); if (!r) return;
    try { const out = await r.stop(); if (out.secs < 0.6) { toast(t('Too short. Hold the idea a little longer.')); return; } const b = await putBlob(out.bytes, 'home'); await sendMsg({ k: 'voice', b, s: out.secs, m: out.mime }); } catch (e) { toast(e.message); }
  },
  play: async (d) => {
    if (audio) { audio.pause(); audio = null; const same = S.ui.playing === d.id; S.ui.playing = null; emit(); if (same) return; }
    try { const url = await blobUrl(d.id, 'home', d.m); audio = new Audio(url); S.ui.playing = d.id; audio.onended = () => { S.ui.playing = null; audio = null; emit(); }; await audio.play(); emit(); } catch { S.ui.playing = null; toast(t('Could not play that voice note.')); emit(); }
  },
  vote: async (d) => { await sendMsg({ k: 'vote', p: d.id, i: +d.i }); },
  msgMenu: (d) => openSheet('confirm', { title: t('Delete this message?'), sub: t('It disappears for everyone.'), act: 'delMsg', id: d.id, label: t('Delete') }),
  delMsg: (d) => { closeSheet(); wsSend({ t: 'del', id: d.id }); S.msgs = S.msgs.filter((x) => x.id !== d.id); emit(); },
  openPoll: () => { resetF({ p_q: '', p_1: '', p_2: '', p_3: '', p_4: '' }); openSheet('poll'); },
  sendPoll: async () => {
    const q = F('p_q', '').trim(), o = [1, 2, 3, 4].map((i) => F('p_' + i, '').trim()).filter(Boolean); if (!q || o.length < 2) { toast(t('Add a question and at least two choices.')); return; }
    closeSheet(); await sendMsg({ k: 'poll', q, o });
  },
});
sheets.poll = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Ask the family'))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>${field(t('Question'), input('p_q', { ph: t('Dinner tonight?') }))}${[1, 2, 3, 4].map((i) => `<div style="margin-top:10px">${input('p_' + i, { ph: t('Choice {n}', { n: i }) })}</div>`).join('')}<div style="margin-top:16px">${btn(t('Send to the family'), 'sendPoll', { cls: 'w' })}</div>`);
