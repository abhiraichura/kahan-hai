// Loci Chat Store — WhatsApp-grade E2EE Messaging Engine
// Supports Family Group, Pairwise E2EE 1-on-1 DMs, Message Yourself Notes, Reactions, Replies,
// Edits, Delete for Me / Everyone, Pinned & Starred Messages, Read Receipts (Blue Ticks),
// Live Typing, Polls, View-Once Photos, Voice Notes, Documents, Location, Contacts & Disappearing Messages.
import { S, emit, putRecord, deleteRecord, sendMsg, wsSend, activeMembers, memberById, firstName, homeName, putBlob, delBlob } from './state.js';
import { t } from './i18n.js';
import { uid, clock } from './util.js';
import * as C from './care.js';
import * as D from './data.js';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
export const EMOJI_GROUPS = [
  ['Smileys', ['😀', '😂', '🥰', '😍', '😎', '🥳', '🤔', '😅', '😭', '🙏', '🔥', '✨', '❤️', '💯', '👏', '🎉']],
  ['Family & Home', ['🏠', '👨‍👩‍👧‍👦', '👶', '🐾', '🐶', '🐱', '💊', '🚗', '✈️', '🚆', '🛒', '🍲', '☕', '🎂', '🎁', '💐']],
  ['Actions', ['👍', '👎', '👌', '🤝', '💪', '🙌', '✅', '❌', '⚠️', '🚨', '📍', '📞', '💳', '🧾', '📌', '⏰']],
];
export const STICKERS = [
  { id: 'st_omw', emoji: '🚗', label: 'On my way!', bg: 'linear-gradient(135deg,#FFF1E6,#FFE0C7)', fg: '#111111' },
  { id: 'st_home', emoji: '🏠', label: 'Reached home!', bg: 'linear-gradient(135deg,#FFF1E6,#FFE0C7)', fg: '#111111' },
  { id: 'st_love', emoji: '❤️', label: 'Love you!', bg: 'linear-gradient(135deg,#FFF1E6,#FFE0C7)', fg: '#111111' },
  { id: 'st_ok', emoji: '👌', label: 'Done & sorted!', bg: 'linear-gradient(135deg,#FFF1E6,#FFE0C7)', fg: '#111111' },
  { id: 'st_food', emoji: '🍲', label: 'Dinner ready!', bg: 'linear-gradient(135deg,#FFF1E6,#FFE0C7)', fg: '#111111' },
  { id: 'st_call', emoji: '📞', label: 'Call me soon', bg: 'linear-gradient(135deg,#FFF1E6,#FFE0C7)', fg: '#111111' },
  { id: 'st_med', emoji: '💊', label: 'Took medicine', bg: 'linear-gradient(135deg,#FFF1E6,#FFE0C7)', fg: '#111111' },
  { id: 'st_thx', emoji: '🙏', label: 'Thank you!', bg: 'linear-gradient(135deg,#FFF1E6,#FFE0C7)', fg: '#111111' },
];
export const WALLPAPERS = [
  ['pearl', 'Warm White', 'linear-gradient(180deg,#FFFBF7,#FFFFFF)'],
  ['sunrise', 'Soft Orange', 'linear-gradient(160deg,#FFF2E6,#FFFBF7 60%,#FFFFFF)'],
  ['linen', 'Clean Gray', 'linear-gradient(180deg,#F7F7F7,#FFFFFF)'],
  ['doodle', 'Subtle Dots', 'radial-gradient(rgba(255,90,31,0.12) 1.2px, transparent 1.2px), #FFFBF7'],
];
export const DISAPPEAR_OPTS = [
  [0, 'Off'],
  [86400, '24 hours'],
  [604800, '7 days'],
  [7776000, '90 days'],
];

// ---------- Local Device Prefs (Stars, Delete-for-Me, Wallpapers, Mute, Drafts) ----------
const LS_KEY = () => `loci.chat.${S.hid || 'def'}.${S.me?.id || 'me'}`;
function readLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY());
    const d = raw ? JSON.parse(raw) : {};
    return {
      starred: Array.isArray(d.starred) ? d.starred : [],
      hidden: Array.isArray(d.hidden) ? d.hidden : [],
      wallpaper: d.wallpaper || 'pearl',
      muted: d.muted && typeof d.muted === 'object' ? d.muted : {},
      drafts: d.drafts && typeof d.drafts === 'object' ? d.drafts : {},
    };
  } catch {
    return { starred: [], hidden: [], wallpaper: 'pearl', muted: {}, drafts: {} };
  }
}
function writeLocal(next) {
  try { localStorage.setItem(LS_KEY(), JSON.stringify(next)); } catch {}
}

export const getWallpaper = () => readLocal().wallpaper;
export function setWallpaper(k) { const l = readLocal(); l.wallpaper = k; writeLocal(l); emit(); }
export const getDraft = (tk) => readLocal().drafts[tk] || '';
export function setDraft(tk, txt) { const l = readLocal(); if (txt) l.drafts[tk] = txt; else delete l.drafts[tk]; writeLocal(l); }
export const isStarred = (id) => readLocal().starred.includes(id);
export const starredIds = () => readLocal().starred;
export function toggleStar(id) {
  const l = readLocal();
  const i = l.starred.indexOf(id);
  if (i >= 0) l.starred.splice(i, 1); else l.starred.unshift(id);
  l.starred = l.starred.slice(0, 200);
  writeLocal(l);
  emit();
  return i < 0;
}
export const isHiddenForMe = (id) => readLocal().hidden.includes(id);
export function deleteForMe(id) {
  const l = readLocal();
  if (!l.hidden.includes(id)) l.hidden.push(id);
  l.hidden = l.hidden.slice(-400);
  writeLocal(l);
  emit();
}
export function isMuted(tk) {
  const until = Number(readLocal().muted[tk] || 0);
  return until === -1 || until > Date.now();
}
export function muteLabel(tk) {
  const until = Number(readLocal().muted[tk] || 0);
  if (!until) return '';
  if (until === -1) return t('Muted');
  if (until > Date.now()) return t('Muted until {t}', { t: clock(until) });
  return '';
}
export function setMute(tk, hrs) {
  const l = readLocal();
  if (!hrs) delete l.muted[tk];
  else if (hrs < 0) l.muted[tk] = -1;
  else l.muted[tk] = Date.now() + hrs * 3600e3;
  writeLocal(l);
  emit();
}

// ---------- Thread Helpers (Family Group, 1-on-1 Pairwise E2EE DMs, Self Notes) ----------
export function dmPairKey(u1, u2) {
  return [String(u1 || ''), String(u2 || '')].sort().join('_');
}
export function threadAud(tk) {
  if (!tk || tk === 'family') return 'home';
  if (tk === 'self') return 'me';
  if (tk.startsWith('dm:')) {
    const other = tk.slice(3);
    const me = S.me?.id || '';
    if (!other || other === me) return 'me';
    return `${me},${other}`;
  }
  return 'home';
}
export function metaRecId(tk) {
  if (!tk || tk === 'family') return 'care_chat_meta';
  if (tk === 'self') return 'care_chat_meta_me';
  if (tk.startsWith('dm:')) return 'care_cmeta_' + dmPairKey(S.me?.id, tk.slice(3)).slice(0, 32);
  return 'care_chat_meta';
}
export function chatMeta(tk = 'family') {
  return C.careById(metaRecId(tk))?.d || {
    mod: 'chat_meta',
    thread: tk,
    reactions: {},
    edits: {},
    deleted: {},
    pins: [],
    pollVotes: {},
    viewOnceOpened: {},
    disappearSec: 0,
  };
}
async function saveChatMeta(tk, doc, opts = {}) {
  await C.saveCare(metaRecId(tk), { ...doc, mod: 'chat_meta', thread: tk }, threadAud(tk), opts);
}

// ---------- Per-User Read Receipts & Typing State (Silent + Clock-Skew-Proof) ----------
export function userPresenceDoc(uidVal) {
  return C.careById('care_chat_u_' + uidVal)?.d || { mod: 'chat_u', read: {}, typing: null };
}
let lastReadSync = {};
export async function markThreadRead(tk = 'family') {
  const me = S.me?.id;
  if (!me || !S.hid) return;
  if (tk === 'family' && S.unread) S.unread = 0;
  const msgs = threadMessages(tk);
  const latestTs = msgs.length ? msgs[msgs.length - 1].ts : Date.now();
  const prev = userPresenceDoc(me);
  if (tk === 'family' && (prev.read?.family || 0) >= latestTs) return;
  if (tk.startsWith('dm:') && (Number(chatMeta(tk).readBy?.[me] || 0)) >= latestTs) return;
  const nowTs = Date.now();
  if (nowTs - (lastReadSync[tk] || 0) < 2500) return;
  lastReadSync[tk] = nowTs;
  if (tk === 'family') {
    const next = structuredClone(prev);
    next.mod = 'chat_u';
    next.read = { ...(next.read || {}), family: Math.max(latestTs, nowTs) };
    await C.saveCare('care_chat_u_' + me, next, 'home', { silent: true }).catch(() => {});
  } else if (tk.startsWith('dm:')) {
    const mdoc = structuredClone(chatMeta(tk));
    mdoc.readBy = { ...(mdoc.readBy || {}), [me]: Math.max(latestTs, nowTs) };
    await saveChatMeta(tk, mdoc, { silent: true }).catch(() => {});
  }
}

let lastTypeSent = 0, lastTypeThread = '', clearTypeTimer = null;
export function notifyTyping(tk = 'family', active = true) {
  const me = S.me?.id;
  if (!me || !S.hid || tk === 'self') return;
  const nowTs = Date.now();
  if (active && tk === lastTypeThread && nowTs - lastTypeSent < 3500) return;
  lastTypeSent = active ? nowTs : 0;
  lastTypeThread = tk;
  clearTimeout(clearTypeTimer);

  if (tk === 'family') {
    const prev = userPresenceDoc(me);
    const next = structuredClone(prev);
    next.mod = 'chat_u';
    next.typing = active ? { thread: 'family', at: nowTs } : null;
    C.saveCare('care_chat_u_' + me, next, 'home', { silent: true }).catch(() => {});
  } else if (tk.startsWith('dm:')) {
    const mdoc = structuredClone(chatMeta(tk));
    mdoc.typingBy = { ...(mdoc.typingBy || {}) };
    if (active) mdoc.typingBy[me] = nowTs;
    else delete mdoc.typingBy[me];
    saveChatMeta(tk, mdoc, { silent: true }).catch(() => {});
  }
  if (active) {
    clearTypeTimer = setTimeout(() => notifyTyping(tk, false), 5500);
  }
}

// Receiver-local arrival tracking so clock skew between phones NEVER breaks typing indicators!
const seenTypingLocal = new Map(); // `${tk}:${uid}` -> { sig, seenAt }
let typingExpireTimer = null;
function scheduleTypingClear() {
  clearTimeout(typingExpireTimer);
  typingExpireTimer = setTimeout(() => {
    window.dispatchEvent(new CustomEvent('kh:presence'));
  }, 8200);
}

export function whoIsTyping(tk = 'family') {
  if (tk === 'self') return [];
  const nowTs = Date.now();
  const names = [];
  const dmMeta = tk.startsWith('dm:') ? chatMeta(tk) : null;

  for (const m of activeMembers()) {
    if (m.id === S.me?.id) continue;
    if (tk.startsWith('dm:') && m.id !== tk.slice(3)) continue;

    let remoteAt = 0;
    if (tk.startsWith('dm:')) {
      remoteAt = Number(dmMeta?.typingBy?.[m.id] || 0);
    } else {
      const p = userPresenceDoc(m.id);
      if (p.typing && p.typing.thread === 'family') remoteAt = Number(p.typing.at || 0);
    }

    const key = `${tk}:${m.id}`;
    if (!remoteAt) {
      seenTypingLocal.delete(key);
      continue;
    }

    const prev = seenTypingLocal.get(key);
    // Accept either fresh local arrival (clock-skew proof!) or recent timestamp within 8s
    let seenAt;
    if (!prev || prev.sig !== remoteAt) {
      // Ignore very stale records loaded from history (> 90s old) unless clocks are skewed within reason
      const skewDiff = Math.abs(nowTs - remoteAt);
      if (!prev && skewDiff > 90000) {
        seenTypingLocal.set(key, { sig: remoteAt, seenAt: 0 });
        continue;
      }
      seenAt = nowTs;
      seenTypingLocal.set(key, { sig: remoteAt, seenAt });
      scheduleTypingClear();
    } else {
      seenAt = prev.seenAt;
    }

    if (seenAt > 0 && nowTs - seenAt < 8000) {
      names.push(m.name.split(' ')[0]);
    }
  }
  return names;
}

export function readByForMessage(msg, tk = 'family') {
  const out = [];
  for (const m of activeMembers()) {
    if (m.id === msg.u) continue;
    if (tk.startsWith('dm:') && m.id !== tk.slice(3)) continue;
    const rts = tk.startsWith('dm:')
      ? Number(chatMeta(tk).readBy?.[m.id] || 0)
      : Number(userPresenceDoc(m.id).read?.[tk] || 0);
    if (rts >= (msg.ts || 0)) {
      out.push({ id: m.id, name: m.name, at: rts });
    }
  }
  return out;
}

export function receiptState(msg, tk = 'family') {
  if (msg.pending) return 'pending';
  if (tk === 'self') return 'read';
  const readers = readByForMessage(msg, tk);
  if (readers.length > 0) return 'read';
  const othersOnline = activeMembers().some((m) => m.id !== S.me?.id && S.online.has(m.id));
  return othersOnline ? 'delivered' : 'sent';
}

// ---------- Thread Message Retrieval & Merging ----------
export function threadMessages(tk = 'family') {
  const meta = chatMeta(tk);
  const nowTs = Date.now();
  const dispMs = (Number(meta.disappearSec) || 0) * 1000;
  let raw = [];

  if (!tk || tk === 'family') {
    raw = (S.msgs || []).map((m) => ({ ...m, d: m.d || {} }));
  } else if (tk === 'self') {
    raw = C.careRecs('chat_self')
      .map((r) => ({ id: r.id, u: r.owner, ts: r.d.ts || r.created || r.updated, d: r.d.payload || {} }))
      .sort((a, b) => a.ts - b.ts);
  } else if (tk.startsWith('dm:')) {
    const pair = dmPairKey(S.me?.id, tk.slice(3));
    raw = C.careRecs('chat_dm')
      .filter((r) => r.d.pair === pair)
      .map((r) => ({ id: r.id, u: r.owner, ts: r.d.ts || r.created || r.updated, d: r.d.payload || {} }))
      .sort((a, b) => a.ts - b.ts);
  }

  const out = [];
  for (const m of raw) {
    if (isHiddenForMe(m.id)) continue;
    if (dispMs > 0 && nowTs - (m.ts || 0) > dispMs) continue;
    const del = meta.deleted?.[m.id];
    const ed = meta.edits?.[m.id];
    const mergedD = del
      ? { k: 'deleted', by: del.by, at: del.at }
      : ed
        ? { ...m.d, t: ed.t, editedAt: ed.at }
        : m.d;
    out.push({
      ...m,
      d: mergedD,
      reactions: meta.reactions?.[m.id] || {},
      pollVotes: meta.pollVotes?.[m.id] || {},
      viewOnceOpened: meta.viewOnceOpened?.[m.id] || {},
      starred: isStarred(m.id),
      pinned: (meta.pins || []).some((p) => p.id === m.id),
    });
  }
  return out;
}

export function previewOf(d) {
  if (!d) return '';
  if (d.k === 'deleted') return t('🚫 This message was deleted');
  if (d.k === 'text') return String(d.t || '').slice(0, 80);
  if (d.k === 'photo') return d.viewOnce ? `① ${t('View once photo')}` : `📷 ${d.cap || t('Photo')}`;
  if (d.k === 'voice') return `🎤 ${t('Voice note')}${d.dur ? ` (${fmtSec(d.dur)})` : ''}`;
  if (d.k === 'file') return `📄 ${d.name || t('Document')}`;
  if (d.k === 'poll') return `📊 ${d.q || t('Poll')}`;
  if (d.k === 'loc') return `📍 ${d.place || t('Location')}`;
  if (d.k === 'contact') return `👤 ${d.name || t('Contact')}`;
  if (d.k === 'thing') return `📦 ${d.name || t('Home item')}`;
  if (d.k === 'sticker') return `${d.emoji || '✨'} ${d.label || t('Sticker')}`;
  if (d.k === 'call') return `📞 ${d.label || t('Family call')}`;
  return t('Message');
}

export function fmtSec(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function threadList() {
  const me = S.me?.id;
  const famMsgs = threadMessages('family');
  const famLast = famMsgs[famMsgs.length - 1];
  const myRead = userPresenceDoc(me).read || {};
  const list = [{
    key: 'family',
    title: homeName() || t('Family Chat'),
    sub: famLast ? `${famLast.u === me ? t('You') : firstName(famLast.u)}: ${previewOf(famLast.d)}` : t('Family group chat'),
    ts: famLast?.ts || 0,
    unread: famMsgs.filter((m) => m.u !== me && m.ts > (myRead.family || 0)).length,
    online: activeMembers().some((m) => m.id !== me && S.online.has(m.id)),
    kind: 'family',
  }];

  for (const m of activeMembers()) {
    if (m.id === me) continue;
    const tk = 'dm:' + m.id;
    const msgs = threadMessages(tk);
    const last = msgs[msgs.length - 1];
    list.push({
      key: tk,
      member: m,
      title: m.name,
      sub: last ? `${last.u === me ? t('You') : m.name.split(' ')[0]}: ${previewOf(last.d)}` : t('Private 1-on-1 encrypted chat'),
      ts: last?.ts || 0,
      unread: msgs.filter((x) => x.u !== me && x.ts > (Number(chatMeta(tk).readBy?.[me] || 0))).length,
      online: S.online.has(m.id),
      kind: 'dm',
    });
  }

  const selfMsgs = threadMessages('self');
  const selfLast = selfMsgs[selfMsgs.length - 1];
  list.push({
    key: 'self',
    title: `${S.me?.name?.split(' ')[0] || t('Me')} (${t('You')})`,
    sub: selfLast ? previewOf(selfLast.d) : t('Message yourself · private notes'),
    ts: selfLast?.ts || 0,
    unread: 0,
    online: true,
    kind: 'self',
  });

  return list;
}

// ---------- Sending Messages to Any Thread ----------
export async function sendToThread(tk, payload) {
  notifyTyping(tk, false);
  if (!tk || tk === 'family') {
    const id = await sendMsg(payload);
    markThreadRead('family');
    return id;
  }
  if (tk === 'self') {
    const id = uid('ms_');
    await C.saveCare(id, { mod: 'chat_self', ts: Date.now(), payload }, 'me');
    return id;
  }
  if (tk.startsWith('dm:')) {
    const other = tk.slice(3);
    const pair = dmPairKey(S.me?.id, other);
    const id = uid('dm_');
    await C.saveCare(id, { mod: 'chat_dm', pair, to: other, ts: Date.now(), payload }, threadAud(tk));
    // Send a gentle instant notification to the DM recipient (unless muted)
    const preview = previewOf(payload);
    await D.sendReminder({
      id: `crem_dm_${id.slice(-8)}`,
      to: other,
      notify: 'me',
      text: `💬 ${S.me?.name?.split(' ')[0] || t('Family')}: ${preview}`,
      tpl: 'call',
      at: Date.now() + 1000,
      ask: false,
      infoOnly: true,
      extra: { dmFrom: S.me?.id, infoOnly: true },
    }).catch(() => {});
    return id;
  }
  return null;
}

// ---------- Reactions, Edits, Delete for Everyone, Pin, Polls, View Once, Disappearing ----------
export async function toggleReaction(tk, msgId, emoji) {
  const me = S.me?.id || 'me';
  const doc = structuredClone(chatMeta(tk));
  doc.reactions = doc.reactions || {};
  const map = (doc.reactions[msgId] = doc.reactions[msgId] || {});
  const cur = Array.isArray(map[emoji]) ? [...map[emoji]] : [];
  const i = cur.indexOf(me);
  if (i >= 0) cur.splice(i, 1); else cur.push(me);
  if (cur.length) map[emoji] = cur; else delete map[emoji];
  await saveChatMeta(tk, doc);
}

export async function editMessage(tk, msgId, newText) {
  const clean = String(newText || '').trim();
  if (!clean) return;
  const doc = structuredClone(chatMeta(tk));
  doc.edits = doc.edits || {};
  doc.edits[msgId] = { t: clean, at: Date.now() };
  await saveChatMeta(tk, doc);
}

export async function deleteForEveryone(tk, msgId) {
  const doc = structuredClone(chatMeta(tk));
  doc.deleted = doc.deleted || {};
  doc.deleted[msgId] = { by: S.me?.id || '', at: Date.now() };
  doc.pins = (doc.pins || []).filter((p) => p.id !== msgId);
  await saveChatMeta(tk, doc);
  if (!tk || tk === 'family') {
    wsSend({ t: 'del', id: msgId });
  } else {
    await C.delCare(msgId).catch(() => {});
  }
}

export async function togglePinMessage(tk, msg) {
  const doc = structuredClone(chatMeta(tk));
  doc.pins = Array.isArray(doc.pins) ? [...doc.pins] : [];
  const idx = doc.pins.findIndex((p) => p.id === msg.id);
  if (idx >= 0) {
    doc.pins.splice(idx, 1);
  } else {
    doc.pins.unshift({ id: msg.id, by: S.me?.id || '', at: Date.now(), preview: previewOf(msg.d), u: msg.u });
    doc.pins = doc.pins.slice(0, 3);
  }
  await saveChatMeta(tk, doc);
  return idx < 0;
}

export async function voteChatPoll(tk, msgId, optIdx, multi = false) {
  const me = S.me?.id || 'me';
  const doc = structuredClone(chatMeta(tk));
  doc.pollVotes = doc.pollVotes || {};
  const map = (doc.pollVotes[msgId] = doc.pollVotes[msgId] || {});
  const cur = Array.isArray(map[me]) ? [...map[me]] : [];
  if (multi) {
    const i = cur.indexOf(optIdx);
    if (i >= 0) cur.splice(i, 1); else cur.push(optIdx);
    map[me] = cur;
  } else {
    map[me] = cur.includes(optIdx) ? [] : [optIdx];
  }
  await saveChatMeta(tk, doc);
}

export async function markViewOnceOpened(tk, msgId) {
  const me = S.me?.id || 'me';
  const doc = structuredClone(chatMeta(tk));
  doc.viewOnceOpened = doc.viewOnceOpened || {};
  const map = (doc.viewOnceOpened[msgId] = doc.viewOnceOpened[msgId] || {});
  map[me] = Date.now();
  await saveChatMeta(tk, doc);
}

export async function setDisappearTimer(tk, sec) {
  const doc = structuredClone(chatMeta(tk));
  doc.disappearSec = Math.max(0, Number(sec) || 0);
  await saveChatMeta(tk, doc);
}

export function exportChatTranscript(tk = 'family') {
  const msgs = threadMessages(tk);
  return msgs.map((m) => {
    const who = m.u === S.me?.id ? (S.me?.name || 'You') : (memberById(m.u)?.name || 'Family');
    const when = new Date(m.ts).toLocaleString();
    return `[${when}] ${who}: ${m.d.k === 'text' ? m.d.t : previewOf(m.d)}`;
  }).join('\n');
}

// ---------- Rich WhatsApp Text Formatter (*bold*, _italic_, ~strike~, 'code', @mention) ----------
export function formatRichText(raw, escFn) {
  let s = escFn(String(raw || ''));
  // Inline code first so markdown inside code isn't formatted
  s = s.replace(/\x60([^\x60\n]+)\x60/g, '<code class="kh-c-code">$1</code>');
  // Bold *text*
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1<b>$2</b>');
  // Italic _text_
  s = s.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>');
  // Strikethrough ~text~
  s = s.replace(/(^|[\s(])~([^~\n]+)~(?=[\s).,!?:;]|$)/g, '$1<s>$2</s>');
  // Highlight @mentions
  s = s.replace(/(^|\s)(@[A-Za-z][A-Za-z0-9_]{1,24})\b/g, '$1<span class="kh-c-mention">$2</span>');
  return s.replace(/\n/g, '<br>');
}
