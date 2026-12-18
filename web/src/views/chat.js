// Loci Chat — Complete WhatsApp-grade E2EE Family & 1-on-1 Messaging Experience
import { S, emit, toast, undoToast, activeMembers, memberById, firstName, colorOf, homeName, isManager, loadMessages, putBlob, blobUrl } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, go, field, input, textarea, select, seg, toggle, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clock, relDay, ago, uid } from '../util.js';
import { pickFile, shrinkImage, saveFile } from '../media.js';
import * as C from '../care.js';
import * as D from '../data.js';
import * as L from '../loc.js';
import * as CS from '../chat_store.js';
import { svgIcon } from '../art/loci_icons.js';
import * as J from '../journey.js';

// Transient UI runtime state (voice recorder, audio playback, search, lightbox, composer drawers)
const rt = {
  thread: 'family',     // 'family' | 'self' | 'dm:<uid>'
  replyTo: null,        // { id, u, preview, k }
  editId: null,         // msgId being edited
  emojiOpen: false,
  emojiTab: 'emoji',    // 'emoji' | 'stickers'
  searchOpen: false,
  searchIdx: 0,
  pinIdx: 0,
  lightbox: null,       // { url, cap, blobId, aud, name }
  pendingPhoto: null,   // { bytes, url }
  // Voice note recorder
  recOn: false,
  recSec: 0,
  recTimer: null,
  mediaRec: null,
  recChunks: [],
  recStream: null,
  // Voice note player
  playId: null,
  playSpeed: 1,
  playPct: 0,
  playCurSec: 0,
  audioEl: null,
  scrollTarget: null,
};

function threadTitle(tk) {
  if (!tk || tk === 'family') return homeName() || t('Family Chat');
  if (tk === 'self') return `${S.me?.name?.split(' ')[0] || t('Me')} (${t('You')})`;
  if (tk.startsWith('dm:')) return memberById(tk.slice(3))?.name || t('Private Chat');
  return t('Chat');
}

function tickHtml(state) {
  if (state === 'pending') return '<span class="kh-tick" title="Sending">🕒</span>';
  if (state === 'sent') return '<span class="kh-tick" title="Sent">✓</span>';
  if (state === 'delivered') return '<span class="kh-tick" title="Delivered">✓✓</span>';
  return '<span class="kh-tick read" title="Read">✓✓</span>';
}

function voiceBarsHtml(seed = '', pct = 0) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) & 0xffff;
  const bars = [];
  for (let i = 0; i < 20; i++) {
    const v = 24 + (((h >> (i % 8)) + i * 19) % 72);
    const lit = pct > 0 && ((i / 20) * 100 <= pct);
    bars.push(`<i class="${lit ? 'kh-vbar-on' : 'kh-vbar-off'}" style="height:${v}%"></i>`);
  }
  return `<div class="kh-vbars">${bars.join('')}</div>`;
}

function renderMessageBody(m, isMe, tk) {
  const d = m.d || {};
  const aud = CS.threadAud(tk);

  if (d.k === 'deleted') {
    return `<div class="kh-c-del">🚫 ${esc(t('This message was deleted'))}</div>`;
  }

  let body = '';
  if (d.k === 'text') {
    body = `<div class="kh-c-txt">${CS.formatRichText(d.t || '', esc)}</div>`;
  } else if (d.k === 'sticker') {
    body = `<div class="kh-c-sticker" style="background:linear-gradient(135deg,#FFF1E6,#FFE2CC);color:#111111"><div style="font-size:44px;line-height:1">${esc(d.emoji || '✨')}</div><div style="font-size:13px;font-weight:800;margin-top:4px">${esc(d.label || '')}</div></div>`;
  } else if (d.k === 'photo') {
    const opened = d.viewOnce && !!m.viewOnceOpened?.[S.me?.id];
    if (d.viewOnce) {
      body = opened
        ? `<div class="kh-c-vo opened">① ${esc(t('Opened'))}</div>`
        : `<button type="button" class="kh-c-vo" data-a="cOpenViewOnce" data-id="${m.id}" data-blob="${esc(d.blob)}" data-aud="${esc(d.aud || aud)}">① ${esc(t('Photo · View once'))}</button>`;
    } else {
      body = `<button type="button" class="kh-c-imgwrap" data-a="cOpenPhoto" data-blob="${esc(d.blob)}" data-aud="${esc(d.aud || aud)}" data-cap="${esc(d.cap || '')}"><img data-blob="${esc(d.blob)}" data-aud="${esc(d.aud || aud)}" alt="" class="kh-c-img"></button>${d.cap ? `<div class="kh-c-txt" style="margin-top:6px">${CS.formatRichText(d.cap, esc)}</div>` : ''}`;
    }
  } else if (d.k === 'voice') {
    const playing = rt.playId === m.id;
    const pct = playing ? rt.playPct : 0;
    const durTxt = playing ? CS.fmtSec(rt.playCurSec) : CS.fmtSec(d.dur || 0);
    const playSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style="margin-left:2px"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
    const pauseSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>';
    body = `<div class="kh-c-voice">
      <button type="button" class="kh-vplay" data-a="cPlayVoice" data-id="${m.id}" data-blob="${esc(d.blob)}" data-aud="${esc(d.aud || aud)}" data-mime="${esc(d.mime || 'audio/webm')}" aria-label="${esc(t('Play'))}">${playing ? pauseSvg : playSvg}</button>
      <div style="flex:1;min-width:0">${voiceBarsHtml(m.id, pct)}<div class="row2" style="margin-top:5px;font-size:11px;font-weight:700"><span>${esc(durTxt)}</span><button type="button" class="kh-vspd" data-a="cVoiceSpeed">${rt.playSpeed}x</button></div></div>
    </div>`;
  } else if (d.k === 'file') {
    const ext = (String(d.name || '').split('.').pop() || 'FILE').toUpperCase().slice(0, 4);
    const kb = d.size ? `${Math.max(1, Math.round(d.size / 1024))} KB` : '';
    body = `<button type="button" class="kh-c-file" data-a="cDownloadFile" data-blob="${esc(d.blob)}" data-aud="${esc(d.aud || aud)}" data-name="${esc(d.name || 'file')}" data-mime="${esc(d.mime || 'application/octet-stream')}">
      <span class="kh-fext">${esc(ext)}</span>
      <span style="min-width:0;flex:1;text-align:left"><div style="font-size:13.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.name || t('Document'))}</div><div style="font-size:11px;opacity:.75">${esc([kb, t('Tap to download')].filter(Boolean).join(' · '))}</div></span>
    </button>`;
  } else if (d.k === 'poll') {
    const votes = m.pollVotes || {};
    const myVotes = Array.isArray(votes[S.me?.id]) ? votes[S.me?.id] : [];
    const totalVoters = Object.values(votes).filter((arr) => Array.isArray(arr) && arr.length).length;
    body = `<div class="kh-c-poll">
      <div style="font-size:14.5px;font-weight:800;margin-bottom:2px">📊 ${esc(d.q || t('Poll'))}</div>
      <div style="font-size:11px;opacity:.72;margin-bottom:8px">${esc(d.multi ? t('Select one or more') : t('Select one'))} · ${totalVoters} ${esc(t('voted'))}</div>
      ${(d.opts || []).map((opt, idx) => {
        const cnt = Object.values(votes).filter((arr) => Array.isArray(arr) && arr.includes(idx)).length;
        const pct = totalVoters ? Math.round((cnt / totalVoters) * 100) : 0;
        const picked = myVotes.includes(idx);
        return `<button type="button" class="kh-cpoll-opt ${picked ? 'on' : ''}" data-a="cVotePoll" data-id="${m.id}" data-idx="${idx}" data-multi="${d.multi ? '1' : '0'}">
          <div class="row2" style="position:relative;z-index:1"><span>${picked ? '✓ ' : ''}${esc(opt)}</span><b>${cnt}</b></div>
          <i class="kh-cpoll-bar" style="width:${pct}%"></i>
        </button>`;
      }).join('')}
    </div>`;
  } else if (d.k === 'loc') {
    const dir = d.lat != null && d.lng != null ? L.directionsUrl(d.lat, d.lng) : '';
    body = `<div class="kh-c-card">
      <div style="font-size:13.5px;font-weight:800">📍 ${esc(d.place || t('Shared Location'))}</div>
      ${d.area ? `<div style="font-size:11.5px;opacity:.78;margin-top:2px">${esc(d.area)}</div>` : ''}
      ${dir ? `<div style="margin-top:8px"><a class="kh-url-btn kh-url-map" href="${esc(dir)}" target="_blank" rel="noopener">🗺️ ${esc(t('Open Google Maps'))}</a></div>` : ''}
    </div>`;
  } else if (d.k === 'contact') {
    body = `<div class="kh-c-card">
      <div class="row2" style="gap:10px">
        <div><div style="font-size:14px;font-weight:800">👤 ${esc(d.name || t('Contact'))}</div><div style="font-size:11.5px;opacity:.78;margin-top:1px">${esc([d.role, d.phone].filter(Boolean).join(' · '))}</div></div>
        ${d.phone ? `<a class="kh-url-btn kh-url-live" href="tel:${esc(d.phone)}" style="margin:0">📞 ${esc(t('Call'))}</a>` : ''}
      </div>
    </div>`;
  } else if (d.k === 'thing') {
    body = `<div class="kh-c-card">
      <div class="row2" style="gap:8px">
        <div style="min-width:0;flex:1"><div style="font-size:13.5px;font-weight:800">📦 ${esc(d.name || t('Home item'))}</div><div style="font-size:11.5px;opacity:.78;margin-top:1px">${esc(d.where || '')}</div></div>
        ${d.thingId ? `<button type="button" class="kh-url-btn kh-url-live" data-a="thing" data-id="${esc(d.thingId)}" style="margin:0">${esc(t('Open'))}</button>` : ''}
      </div>
    </div>`;
  } else if (d.k === 'call') {
    body = `<div class="kh-c-card">
      <div style="font-size:14px;font-weight:800">${d.video ? '📹' : '📞'} ${esc(d.label || t('Family Call'))}</div>
      <div style="font-size:11.5px;opacity:.8;margin-top:2px">${esc(t('Tap below to join immediately'))}</div>
      ${d.url && /^https:\/\//i.test(d.url) ? `<div style="margin-top:8px"><a class="kh-url-btn kh-url-live" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${d.video ? '📹 ' + esc(t('Join Video Call')) : '📞 ' + esc(t('Join Voice Call'))}</a></div>` : ''}
    </div>`;
  } else if (d.k === 'locked') {
    body = `<div class="kh-c-del">🔒 ${esc(t('Encrypted with an older key'))}</div>`;
  }

  // Forwarded banner
  const fwdHtml = d.forwarded ? `<div class="kh-c-fwd">↪ ${esc(t('Forwarded'))}</div>` : '';

  // Quoted reply block
  const repHtml = d.replyTo
    ? `<button type="button" class="kh-c-quote" data-a="cJumpMsg" data-id="${esc(d.replyTo.id)}">
        <div class="kh-c-qwho">${esc(d.replyTo.u === S.me?.id ? t('You') : firstName(d.replyTo.u))}</div>
        <div class="kh-c-qtxt">${esc(d.replyTo.preview || '')}</div>
      </button>`
    : '';

  return fwdHtml + repHtml + body;
}

// =========================================================================
// MAIN CHAT VIEW (#/chat)
// =========================================================================
views.chat = () => {
  const tk = rt.thread || 'family';
  const msgs = CS.threadMessages(tk);
  const meta = CS.chatMeta(tk);
  const threads = CS.threadList();
  const typingNames = CS.whoIsTyping(tk);
  const wpKey = CS.getWallpaper();
  const wpObj = CS.WALLPAPERS.find((x) => x[0] === wpKey) || CS.WALLPAPERS[0];
  const draft = F('c_txt', CS.getDraft(tk));
  const searchQ = rt.searchOpen ? F('c_sq', '').trim().toLowerCase() : '';
  const searchHits = searchQ
    ? msgs.filter((m) => (m.d.k === 'text' && (m.d.t || '').toLowerCase().includes(searchQ)) || CS.previewOf(m.d).toLowerCase().includes(searchQ)).map((m) => m.id)
    : [];
  const activeSearchId = searchHits.length ? searchHits[Math.min(rt.searchIdx, searchHits.length - 1)] : '';
  const dmOther = tk.startsWith('dm:') ? memberById(tk.slice(3)) : null;

  // Subtitle line: Typing > Online count > Private E2EE
  let subLine = '';
  if (typingNames.length) {
    subLine = `<span style="color:#FF5A1F;font-weight:800">${esc(typingNames.join(', '))} ${esc(typingNames.length > 1 ? t('typing') : t('typing'))}<span class="kh-typing-dots"><i></i><i></i><i></i></span></span>`;
  } else if (tk === 'family') {
    const onCnt = activeMembers().filter((m) => S.online.has(m.id) || m.id === S.me?.id).length;
    subLine = esc(t('{a} of {b} online · E2EE', { a: onCnt, b: activeMembers().length }));
  } else if (tk === 'self') {
    subLine = esc(t('Private notes · Only you'));
  } else if (dmOther) {
    subLine = S.online.has(dmOther.id) ? `<span style="color:#FF5A1F;font-weight:700">● ${esc(t('Online'))}</span> · ${esc(t('Private E2EE'))}` : esc(t('Private 1-on-1 E2EE'));
  }
  const mutedTxt = CS.muteLabel(tk);

  // Header (Matches Screen 3: Bold "Family" + member names on left, overlapping circular avatar stack on right)
  const allMems = activeMembers();
  const memberSubtitle = tk === 'family'
    ? allMems.map((m) => m.name.split(' ')[0]).join(', ')
    : subLine;
  const avStack = tk === 'family'
    ? `<div class="kh-av-stack">${allMems.slice(0, 5).map((m) => {
        const c = colorOf(m);
        return `<span style="background:${c.bg};color:${c.fg}">${esc((m.name || '?')[0].toUpperCase())}</span>`;
      }).join('')}</div>`
    : `<span class="kh-chat-av" style="background:${dmOther ? colorOf(dmOther).bg : '#FFF1E6'};color:${dmOther ? colorOf(dmOther).fg : '#FF5A1F'};width:34px;height:34px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800">${dmOther ? esc((dmOther.name || '?')[0].toUpperCase()) : '📝'}</span>`;

  const header = `<div class="kh-chat-hdr">
    <button type="button" data-a="cInfoOpen" style="min-width:0;flex:1;text-align:left;background:none;border:0;padding:0;cursor:pointer">
      <div class="h1 s" style="font-size:26px;line-height:1.1">${esc(tk === 'family' ? t('Family') : threadTitle(tk))}${mutedTxt ? ' 🔕' : ''}</div>
      <div id="kh_chat_sub" class="cp" style="font-size:12.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${typingNames.length ? subLine : esc(memberSubtitle)}</div>
    </button>
    <div class="row" style="gap:6px;flex-shrink:0">
      <button type="button" data-a="cInfoOpen" style="background:none;border:0;padding:0;cursor:pointer">${avStack}</button>
      <button class="gb" data-a="cToggleSearch" type="button" aria-label="${esc(t('Search'))}" style="width:34px;height:34px">${icon('search', 15, 2)}</button>
      <button class="gb" data-a="cCallOpen" type="button" aria-label="${esc(t('Call'))}" style="width:34px;height:34px">${svgIcon('phone', 16, 2)}</button>
    </div>
  </div>`;

  // Horizontal Thread Switcher (Family Group | Private 1-on-1 DMs | Message Yourself)
  const threadStrip = `<div class="kh-pill-strip" style="padding:8px 16px 4px">${threads.map((th) => `<button type="button" class="kh-pill-stat ${th.key === tk ? 'kh-th-on' : ''}" data-a="cSwitchThread" data-tk="${esc(th.key)}" style="padding:6px 11px;font-size:12px">
    <span style="width:7px;height:7px;border-radius:50%;background:${th.key === tk ? '#FFFFFF' : (th.online ? '#FF5A1F' : '#111111')}"></span>
    <span>${esc(th.title.split(' ')[0])}</span>
    ${th.unread > 0 ? `<b class="kh-c-badge">${th.unread}</b>` : ''}
  </button>`).join('')}</div>`;

  // Search bar (when toggled open)
  const searchBar = rt.searchOpen
    ? `<div class="px" style="margin-top:6px"><div class="sr gl" style="margin:0;padding:4px 8px 4px 12px">${icon('search', 15, 2)}<input id="f_c_sq" data-f="c_sq" data-live="cSearchLive" value="${esc(F('c_sq', ''))}" placeholder="${esc(t('Search in chat…'))}" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:13.5px;outline:none;color:var(--kh-ink)">${searchHits.length ? `<span class="cp" style="font-size:11.5px;margin-right:4px">${Math.min(rt.searchIdx + 1, searchHits.length)}/${searchHits.length}</span><button class="gb" data-a="cSearchNav" data-d="-1" type="button" style="width:26px;height:26px">↑</button><button class="gb" data-a="cSearchNav" data-d="1" type="button" style="width:26px;height:26px">↓</button>` : ''}<button class="gb" data-a="cToggleSearch" type="button" style="width:26px;height:26px">${icon('x', 13, 2.2)}</button></div></div>`
    : '';

  // Pinned Message Banner (WhatsApp-style top pin strip)
  const pins = meta.pins || [];
  const curPin = pins.length ? pins[rt.pinIdx % pins.length] : null;
  const pinBar = curPin
    ? `<div class="kh-pin-bar gl"><button type="button" data-a="cPinJump" data-id="${esc(curPin.id)}" style="flex:1;text-align:left;min-width:0;background:none;border:0;padding:0;cursor:pointer"><div style="font-size:10.5px;font-weight:800;color:var(--kh-ac);text-transform:uppercase">📌 ${esc(t('Pinned'))}${pins.length > 1 ? ` (${(rt.pinIdx % pins.length) + 1}/${pins.length})` : ''}</div><div style="font-size:12.5px;font-weight:600;color:var(--kh-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(curPin.preview)}</div></button><button class="gb" data-a="cUnpinDirect" data-id="${esc(curPin.id)}" type="button" style="width:26px;height:26px">${icon('x', 12, 2.2)}</button></div>`
    : '';

  // Disappearing Messages subtle pill
  const dispPill = meta.disappearSec
    ? `<div style="text-align:center;margin:6px 0 2px"><span class="pill ac" style="font-size:11px">⏳ ${esc(t('Disappearing messages: {d}', { d: t(CS.DISAPPEAR_OPTS.find((x) => x[0] === meta.disappearSec)?.[1] || 'On') }))}</span></div>`
    : '';

  // Render Messages with Date Separators, Grouped Senders, Reactions & Read Receipts
  let feedHtml = '';
  if (tk === 'family' && S.moreMsgs) {
    feedHtml += `<div style="text-align:center;margin:6px 0 10px"><button class="btn s g" data-a="cLoadMore" type="button" style="height:30px;padding:0 14px;font-size:12px">${esc(t('Load earlier messages'))}</button></div>`;
  }
  if (!msgs.length) {
    feedHtml += `<div style="padding:36px 20px">${empty('chat', tk === 'self' ? t('Message yourself') : t('Start the conversation'), tk === 'self' ? t('Save quick links, shopping notes, voice memos, or photos — private to you.') : t('End-to-end encrypted with reactions, voice notes, polls, photos, documents & live location.'))}</div>`;
  } else {
    let lastDay = '', prevU = '', prevTs = 0;
    for (const m of msgs) {
      const dayLbl = relDay(m.ts);
      if (dayLbl !== lastDay) {
        lastDay = dayLbl;
        prevU = '';
        feedHtml += `<div class="kh-c-day"><span>${esc(dayLbl)}</span></div>`;
      }
      const isMe = m.u === S.me?.id;
      const grouped = prevU === m.u && (m.ts - prevTs) < 3 * 60e3;
      prevU = m.u; prevTs = m.ts;
      const sender = memberById(m.u), col = colorOf(sender);
      const isHit = searchQ && searchHits.includes(m.id);
      const isActiveHit = activeSearchId === m.id;
      const isSticker = m.d?.k === 'sticker';
      const rxEntries = Object.entries(m.reactions || {}).filter(([, arr]) => Array.isArray(arr) && arr.length);

      const rxBar = rxEntries.length
        ? `<div class="kh-rx-bar ${isMe ? 'me' : ''}">${rxEntries.map(([em, arr]) => `<button type="button" class="kh-rx-pill ${arr.includes(S.me?.id) ? 'on' : ''}" data-a="cReact" data-id="${m.id}" data-em="${esc(em)}">${em}${arr.length > 1 ? ` <b>${arr.length}</b>` : ''}</button>`).join('')}</div>`
        : '';

      const metaRow = `<div class="kh-c-out-meta">${m.pinned ? '<span>📌</span>' : ''}${m.starred ? '<span>★</span>' : ''}${m.d?.editedAt ? `<span>${esc(t('Edited'))}</span>` : ''}<span>${esc(clock(m.ts).toLowerCase())}</span>${isMe ? tickHtml(CS.receiptState(m, tk)) : ''}</div>`;
      const isPickupConfirm = m.d?.k === 'text' && /^✓\s*(Pickup set|I’ll handle)/i.test(m.d.t || '');

      if (isPickupConfirm) {
        feedHtml += `<div class="kh-chat-confirm" data-mid="${m.id}" data-a="cMsgMenu" data-id="${m.id}"><span>${esc(m.d.t)}</span></div>`;
      } else {
        feedHtml += `<div class="kh-c-row ${isMe ? 'me' : 'them'} ${grouped ? 'grp' : ''} ${isActiveHit ? 'hit-hi' : isHit ? 'hit' : ''}" data-mid="${m.id}" data-who="${esc(m.u)}" data-prev="${esc(CS.previewOf(m.d))}">
          ${!isMe && tk === 'family' ? (grouped ? '<span class="kh-c-avsp"></span>' : `<span class="kh-c-miniav" style="background:${col.bg};color:${col.fg}">${esc((sender?.name || '?')[0].toUpperCase())}</span>`) : ''}
          <div class="kh-c-col">
            ${!isMe && tk === 'family' && !grouped && !isSticker ? `<div class="kh-c-sname">${esc(sender?.name?.split(' ')[0] || t('Family'))}</div>` : ''}
            <div class="kh-c-bub ${isMe ? 'me' : 'them'} ${isSticker ? 'stk' : ''}" data-a="cMsgMenu" data-id="${m.id}">
              ${renderMessageBody(m, isMe, tk)}
            </div>
            ${rxBar}
            ${metaRow}
          </div>
        </div>`;
      }
    }
  }

  // Embedded Smart Assistant Coordination Card inside Family Chat (matches Screen 3: "Nobody is on the way" + "Ask Ravi" / "I'll go")
  const actJrns = tk === 'family' ? J.activeJourneys() : [];
  const otherMems = allMems.filter((m) => m.id !== S.me?.id);
  if (actJrns.length && otherMems.length) {
    const j0 = actJrns[0], f0 = J.fuseJourneyState(j0);
    const helper = otherMems[0], hName = helper.name.split(' ')[0];
    const etaStr = f0.eta ? clock(f0.eta).toLowerCase() : '';
    const orbBadge = `<svg viewBox="0 0 28 28" width="28" height="28" style="flex-shrink:0"><circle cx="14" cy="14" r="12" fill="#FFF7F0" stroke="#FFD6B8" stroke-width="1.3"/><circle cx="14" cy="14" r="7" fill="none" stroke="#FF5A1F" stroke-width="1.2"/><circle cx="14" cy="14" r="2.8" fill="#FF5A1F"/><circle cx="20" cy="8" r="2.2" fill="#FF5A1F"/></svg>`;
    feedHtml += `<div class="kh-chat-assist">
      <div class="row" style="gap:10px;align-items:flex-start">
        ${orbBadge}
        <div style="min-width:0;flex:1">
          <div class="t2" style="font-size:15.5px;font-weight:800">${esc(t('Nobody is on the way'))}</div>
          <div class="cp" style="font-size:12.5px;margin-top:2px;line-height:1.38">${esc(f0.storySentence)}</div>
        </div>
      </div>
      <div class="row" style="gap:9px;margin-top:12px">
        <button class="btn ac" data-a="cAssistAsk" data-name="${esc(hName)}" data-topic="${esc(f0.storySentence)}" type="button" style="flex:1;height:40px">${esc(t('Ask {n}', { n: hName }))}</button>
        <button class="btn g" data-a="cAssistIllGo" data-name="${esc(S.me?.name?.split(' ')[0] || t('Me'))}" data-eta="${esc(etaStr)}" type="button" style="height:40px;padding:0 16px">${esc(t('I’ll go'))}</button>
      </div>
    </div>`;
  }

  // @Mention autocomplete popup (triggers when draft ends with @word)
  const mentionM = !rt.recOn && draft.match(/(?:^|\s)@([A-Za-z0-9_]*)$/);
  const mentionList = mentionM
    ? activeMembers().filter((m) => m.id !== S.me?.id && m.name.toLowerCase().includes(mentionM[1].toLowerCase())).slice(0, 5)
    : [];
  const mentionBar = mentionList.length
    ? `<div class="kh-c-mentions gl">${mentionList.map((m) => `<button type="button" class="chip" data-a="cPickMention" data-n="${esc(m.name.split(' ')[0])}">@${esc(m.name.split(' ')[0])}</button>`).join('')}</div>`
    : '';

  // Reply / Edit context bar above composer
  const ctxBar = rt.editId
    ? `<div class="kh-c-ctx gl"><div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;color:var(--kh-ac)">✏️ ${esc(t('Editing message'))}</div><div class="cp" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(F('c_txt', ''))}</div></div><button class="gb" data-a="cCancelCtx" type="button" style="width:28px;height:28px">${icon('x', 13, 2.2)}</button></div>`
    : rt.replyTo
      ? `<div class="kh-c-ctx gl"><div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;color:var(--kh-ac)">↩ ${esc(t('Replying to {n}', { n: rt.replyTo.u === S.me?.id ? t('You') : firstName(rt.replyTo.u) }))}</div><div class="cp" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(rt.replyTo.preview)}</div></div><button class="gb" data-a="cCancelCtx" type="button" style="width:28px;height:28px">${icon('x', 13, 2.2)}</button></div>`
      : '';

  // Emoji & Sticker Picker Tray
  const emojiTray = rt.emojiOpen
    ? `<div class="kh-c-etray gl">
        <div class="row2" style="margin-bottom:8px">
          <div class="row" style="gap:6px"><button type="button" class="chip ${rt.emojiTab === 'emoji' ? 'on' : ''}" data-a="cEmojiTab" data-v="emoji" style="height:28px;padding:0 11px;font-size:12px">😀 ${esc(t('Emoji'))}</button><button type="button" class="chip ${rt.emojiTab === 'stickers' ? 'on' : ''}" data-a="cEmojiTab" data-v="stickers" style="height:28px;padding:0 11px;font-size:12px">✨ ${esc(t('Stickers'))}</button></div>
          <button class="gb" data-a="cToggleEmoji" type="button" style="width:28px;height:28px">${icon('x', 13, 2.2)}</button>
        </div>
        ${rt.emojiTab === 'stickers'
          ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px">${CS.STICKERS.map((st) => `<button type="button" class="kh-stk-btn" data-a="cSendSticker" data-sid="${st.id}" style="background:${st.bg};color:${st.fg}"><span style="font-size:24px">${st.emoji}</span><span style="font-size:10px;font-weight:800;margin-top:2px">${esc(st.label)}</span></button>`).join('')}</div>`
          : `<div style="max-height:168px;overflow:auto;display:flex;flex-direction:column;gap:8px">${CS.EMOJI_GROUPS.map(([grp, arr]) => `<div><div class="cp" style="font-size:10.5px;font-weight:800;margin-bottom:4px">${esc(t(grp))}</div><div style="display:grid;grid-template-columns:repeat(8,1fr);gap:4px">${arr.map((em) => `<button type="button" class="kh-em-btn" data-a="cAddEmoji" data-em="${em}">${em}</button>`).join('')}</div></div>`).join('')}</div>`}
      </div>`
    : '';

  // Composer Bar (Matches Screen 3: circular paperclip button + white pill input + circular #FF5A1F send/voice button)
  const composer = rt.recOn
    ? `<div class="kh-c-comp-row">
        <button class="gb" data-a="cRecCancel" type="button" aria-label="${esc(t('Cancel'))}" style="width:42px;height:42px;color:#111111">${icon('trash', 17, 2)}</button>
        <div class="kh-c-pill-inp" style="justify-content:center;padding:10px 14px"><span class="kh-rec-dot"></span><b style="font-size:15px;margin-left:8px">${esc(CS.fmtSec(rt.recSec))}</b><span class="cp" style="font-size:12px;margin-left:6px">${esc(t('Recording…'))}</span></div>
        <button class="kh-c-send" data-a="cRecSend" type="button" aria-label="${esc(t('Send'))}">${icon('send', 17, 2.3)}</button>
      </div>`
    : `<div class="kh-c-comp-row">
        <button class="gb" data-a="cAttachOpen" type="button" aria-label="${esc(t('Attach'))}" style="width:42px;height:42px;flex-shrink:0">${svgIcon('clip', 18, 2)}</button>
        <div class="kh-c-pill-inp">
          <input id="f_c_txt" data-f="c_txt" data-live="cDraftLive" value="${esc(draft)}" placeholder="${esc(t('Message…'))}" autocomplete="off" enterkeyhint="send" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:16px;color:var(--kh-ink);outline:none;padding:6px 0">
          <button type="button" data-a="cToggleEmoji" aria-label="${esc(t('Emoji'))}" style="background:none;border:0;font-size:17px;padding:4px;cursor:pointer">😊</button>
          <button id="kh_c_mic" type="button" data-a="cRecStart" aria-label="${esc(t('Voice note'))}" style="background:none;border:0;color:var(--kh-ink2);padding:4px 6px;cursor:pointer;display:${draft.trim() ? 'none' : 'inline-flex'}">${icon('mic', 17, 2)}</button>
        </div>
        <button class="kh-c-send" data-a="cSendText" type="button" aria-label="${esc(t('Send'))}">${icon('send', 17, 2.3)}</button>
      </div>`;

  // Fullscreen Photo Lightbox overlay
  const lightboxHtml = rt.lightbox
    ? `<div class="kh-lb" data-a="cCloseLightbox">
        <div class="kh-lb-top"><button class="gb" data-a="cCloseLightbox" type="button" style="width:38px;height:38px">${icon('x', 19, 2.2)}</button>${rt.lightbox.url && !rt.lightbox.viewOnce ? `<a class="btn s g" href="${esc(rt.lightbox.url)}" download="${esc(rt.lightbox.name || 'loci-photo.jpg')}" style="height:34px;padding:0 13px;font-size:12.5px">⬇ ${esc(t('Save'))}</a>` : ''}</div>
        <img src="${esc(rt.lightbox.url)}" alt="" style="max-width:94vw;max-height:76vh;border-radius:18px;box-shadow:0 20px 50px rgba(0,0,0,.45)">
        ${rt.lightbox.cap ? `<div style="color:#fff;font-size:14.5px;font-weight:600;margin-top:12px;text-align:center;max-width:88vw">${esc(rt.lightbox.cap)}</div>` : ''}
      </div>`
    : '';

  return {
    variant: 'chat',
    nav: 'c',
    title: threadTitle(tk),
    keepScroll: true,
    html: `<div class="kh-chat-shell" style="background:${wpObj[2]};${wpKey === 'doodle' ? 'background-size:18px 18px;' : ''}">
      ${header}
      ${threadStrip}
      ${searchBar}
      ${pinBar}
      <div id="kh_chat_feed" class="kh-chat-feed">${dispPill}${feedHtml}</div>
      <div class="kh-chat-dock">${mentionBar}${ctxBar}${emojiTray}${composer}</div>
      ${lightboxHtml}
    </div>`,
    mounted: (el) => {
      CS.markThreadRead(tk);
      const feed = el.querySelector('#kh_chat_feed');
      const inp = el.querySelector('#f_c_txt');
      if (inp) {
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' && !ev.shiftKey) {
            ev.preventDefault();
            A.cSendText();
          }
        });
      }
      // Load encrypted photos inside feed
      el.querySelectorAll('img[data-blob]').forEach(async (im) => {
        try { im.src = await blobUrl(im.dataset.blob, im.dataset.aud || 'home'); } catch {}
      });
      // Scroll to target search/reply message OR bottom on fresh render
      if (feed) {
        // Clicking any nested <a> or <button> inside a bubble (Polls, Voice Play, Download, Open Maps, Open SOS) should NOT trigger cMsgMenu
        feed.addEventListener('click', (ev) => {
          if (ev.target.closest?.('a[href]')) { ev.stopPropagation(); return; }
          const innerBtn = ev.target.closest?.('button[data-a]');
          if (innerBtn && innerBtn.dataset.a !== 'cMsgMenu') {
            ev.stopPropagation();
          }
        }, true);
        if (rt.scrollTarget || activeSearchId) {
          const tid = rt.scrollTarget || activeSearchId;
          rt.scrollTarget = null;
          const target = feed.querySelector(`[data-mid="${CSS.escape(tid)}"]`);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (!rt.searchOpen) {
          feed.scrollTop = feed.scrollHeight;
        }
        // Touch swipe-right on any message row to Reply (WhatsApp gesture!)
        let sx = 0, sy = 0, swRow = null;
        feed.addEventListener('touchstart', (e) => {
          const row = e.target.closest?.('.kh-c-row');
          if (!row) return;
          sx = e.touches[0].clientX; sy = e.touches[0].clientY; swRow = row;
        }, { passive: true });
        feed.addEventListener('touchend', (e) => {
          if (!swRow) return;
          const dx = e.changedTouches[0].clientX - sx;
          const dy = Math.abs(e.changedTouches[0].clientY - sy);
          if (dx > 62 && dy < 40) {
            rt.replyTo = { id: swRow.dataset.mid, u: swRow.dataset.who, preview: swRow.dataset.prev };
            rt.editId = null;
            emit();
            setTimeout(() => document.getElementById('f_c_txt')?.focus?.(), 40);
          }
          swRow = null;
        }, { passive: true });
      }
    },
  };
};

// =========================================================================
// SHEETS: Message Actions + Reactions, Message Info, Attach Drawer, Photo Preview, Poll, Forward, Call, Chat Info
// =========================================================================
sheets.cMsgAct = (sh) => {
  const tk = rt.thread || 'family';
  const m = CS.threadMessages(tk).find((x) => x.id === sh.id);
  if (!m || m.d?.k === 'deleted') return '';
  const isMe = m.u === S.me?.id;
  const canEdit = isMe && m.d?.k === 'text' && (Date.now() - (m.ts || 0) < 15 * 60e3);
  const canDelAll = isMe || isManager();
  return sheetFrame(`<div class="row2"><div class="t2" style="font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:78%">${esc(CS.previewOf(m.d))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 19, 2)}</button></div>
    <div class="kh-rx-pick">${CS.QUICK_REACTIONS.map((em) => `<button type="button" class="kh-rx-big" data-a="cReactSheet" data-id="${m.id}" data-em="${em}">${em}</button>`).join('')}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">
      <button class="btn s g" data-a="cReplyStart" data-id="${m.id}" type="button">↩ ${esc(t('Reply'))}</button>
      <button class="btn s g" data-a="cForwardOpen" data-id="${m.id}" type="button">↪ ${esc(t('Forward'))}</button>
      ${m.d?.k === 'text' ? `<button class="btn s g" data-a="cCopyMsg" data-id="${m.id}" type="button">${icon('copy', 14, 2)} ${esc(t('Copy'))}</button>` : ''}
      <button class="btn s g" data-a="cStarMsg" data-id="${m.id}" type="button">${m.starred ? '★ ' + esc(t('Unstar')) : '☆ ' + esc(t('Star'))}</button>
      <button class="btn s g" data-a="cPinMsg" data-id="${m.id}" type="button">📌 ${esc(m.pinned ? t('Unpin') : t('Pin'))}</button>
      <button class="btn s g" data-a="cMsgInfoOpen" data-id="${m.id}" type="button">ℹ️ ${esc(t('Read info'))}</button>
      ${m.d?.k === 'text' ? `<button class="btn s ac" data-a="cToSmartAdd" data-id="${m.id}" type="button" style="grid-column:1 / -1">✨ ${esc(t('Turn into Loci Task / Reminder'))}</button>` : ''}
      ${canEdit ? `<button class="btn s g" data-a="cEditStart" data-id="${m.id}" type="button">✏️ ${esc(t('Edit'))}</button>` : ''}
      <button class="btn s g" data-a="cDelMe" data-id="${m.id}" type="button">${esc(t('Delete for me'))}</button>
      ${canDelAll ? `<button class="btn s warn" data-a="cDelAll" data-id="${m.id}" type="button" style="grid-column:1 / -1">${icon('trash', 14, 2)} ${esc(t('Delete for everyone'))}</button>` : ''}
    </div>`);
};

sheets.cMsgInfo = (sh) => {
  const tk = rt.thread || 'family';
  const m = CS.threadMessages(tk).find((x) => x.id === sh.id);
  if (!m) return '';
  const readers = CS.readByForMessage(m, tk);
  const rxList = Object.entries(m.reactions || {}).filter(([, arr]) => arr.length);
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Message info'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="gl card s" style="margin-top:10px;padding:11px 13px"><div class="t2" style="font-size:14px">${esc(CS.previewOf(m.d))}</div><div class="cp" style="margin-top:3px;font-size:12px">${esc(t('Sent {t}', { t: new Date(m.ts).toLocaleString() }))}</div></div>
    <div class="lbl" style="margin-top:14px">✓✓ ${esc(t('Read by ({n})', { n: readers.length }))}</div>
    <div style="margin-top:6px;display:flex;flex-direction:column;gap:6px">${readers.length ? readers.map((r) => `<div class="gl card s row2" style="padding:9px 13px"><span class="t2" style="font-size:14px">${esc(r.name)}</span><span class="cp">${esc(clock(r.at))}</span></div>`).join('') : `<div class="cp">${esc(t('Delivered — waiting for family to open chat.'))}</div>`}</div>
    ${rxList.length ? `<div class="lbl" style="margin-top:14px">${esc(t('Reactions'))}</div><div style="margin-top:6px;display:flex;flex-direction:column;gap:6px">${rxList.map(([em, uids]) => `<div class="gl card s row2" style="padding:8px 12px"><span style="font-size:18px">${em}</span><span class="cp">${esc(uids.map((u) => u === S.me?.id ? t('You') : firstName(u)).join(', '))}</span></div>`).join('')}</div>` : ''}`);
};

sheets.cAttach = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Share in chat'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px">
    <button class="gl card s" data-a="cPhotoPick" type="button" style="padding:14px 8px;text-align:center"><span class="ib rose" style="width:40px;height:40px;margin:0 auto">${icon('cam', 19, 2)}</span><div style="font-size:12.5px;font-weight:700;margin-top:6px">${esc(t('Photo'))}</div></button>
    <button class="gl card s" data-a="cFilePick" type="button" style="padding:14px 8px;text-align:center"><span class="ib lav" style="width:40px;height:40px;margin:0 auto">${icon('file', 19, 2)}</span><div style="font-size:12.5px;font-weight:700;margin-top:6px">${esc(t('Document'))}</div></button>
    <button class="gl card s" data-a="cPollOpen" type="button" style="padding:14px 8px;text-align:center"><span class="ib amber" style="width:40px;height:40px;margin:0 auto">${icon('spark', 19, 2)}</span><div style="font-size:12.5px;font-weight:700;margin-top:6px">${esc(t('Poll'))}</div></button>
    <button class="gl card s" data-a="cShareLoc" type="button" style="padding:14px 8px;text-align:center"><span class="ib teal" style="width:40px;height:40px;margin:0 auto">${icon('pin', 19, 2)}</span><div style="font-size:12.5px;font-weight:700;margin-top:6px">${esc(t('Location'))}</div></button>
    <button class="gl card s" data-a="cContactOpen" type="button" style="padding:14px 8px;text-align:center"><span class="ib green" style="width:40px;height:40px;margin:0 auto">${icon('people', 19, 2)}</span><div style="font-size:12.5px;font-weight:700;margin-top:6px">${esc(t('Contact'))}</div></button>
    <button class="gl card s" data-a="cThingOpen" type="button" style="padding:14px 8px;text-align:center"><span class="ib amber" style="width:40px;height:40px;margin:0 auto">${icon('home', 19, 2)}</span><div style="font-size:12.5px;font-weight:700;margin-top:6px">${esc(t('Home Item'))}</div></button>
  </div>`);

sheets.cPhotoSend = () => {
  const ph = rt.pendingPhoto;
  if (!ph) return '';
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Send photo'))}</div><button class="gb gl" data-a="cPhotoCancel" type="button">${icon('x', 20, 2)}</button></div>
    <img src="${esc(ph.url)}" alt="" style="width:100%;max-height:240px;object-fit:cover;border-radius:20px;margin-top:12px">
    ${field(t('Caption (optional)'), input('cp_cap', { ph: t('Add a caption…'), enter: 'cPhotoConfirm' }))}
    <div class="row2 gl card s" style="margin-top:10px;padding:10px 13px"><div><div class="t2" style="font-size:14px">① ${esc(t('View once'))}</div><div class="cp" style="font-size:11.5px">${esc(t('Photo closes permanently after being opened once'))}</div></div>${toggle('cp_vo', F('cp_vo', false))}</div>
    <div style="margin-top:14px">${btn(t('Send encrypted photo'), 'cPhotoConfirm', { cls: 'w ac' })}</div>`);
};

sheets.cPoll = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Create poll'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Question'), input('cpl_q', { ph: t('What should we make for dinner?') }))}
  ${field(t('Options (comma separated)'), input('cpl_opts', { ph: t('Pav Bhaji, Dosa, Paneer, Khichdi'), enter: 'cPollSend' }))}
  <div class="row2 gl card s" style="margin-top:10px;padding:10px 13px"><div><div class="t2" style="font-size:14px">${esc(t('Allow multiple answers'))}</div></div>${toggle('cpl_multi', F('cpl_multi', false))}</div>
  <div style="margin-top:14px">${btn(t('Send poll'), 'cPollSend', { cls: 'w ac' })}</div>`);

sheets.cContact = () => {
  const ms = activeMembers();
  const docs = C.petList().filter((p) => p.vet || p.vetPhone).map((p) => ({ name: p.vet || `${p.name} Vet`, role: `${p.name} Vet`, phone: p.vetPhone }));
  const h = C.healthOf(S.me?.id || 'me');
  if (h.doctor || h.doctorPhone) docs.unshift({ name: h.doctor || t('Family Doctor'), role: t('Doctor'), phone: h.doctorPhone });
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Share contact'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Name'), input('cc_name', { ph: t('Plumber, Doctor, Neighbor…') }))}
    <div class="grid2">${field(t('Phone'), input('cc_phone', { type: 'tel', inputmode: 'tel', ph: '+91…' }))}${field(t('Role (optional)'), input('cc_role', { ph: t('Electrician, Vet…') }))}</div>
    <div style="margin-top:12px">${btn(t('Share contact card'), 'cContactSend', { cls: 'w ac' })}</div>
    ${docs.length ? `<div class="lbl" style="margin-top:14px">${esc(t('Quick saved doctors & vets'))}</div><div style="margin-top:6px;display:flex;flex-direction:column;gap:6px">${docs.map((d) => `<button type="button" class="gl card s row2" data-a="cContactQuick" data-name="${esc(d.name)}" data-role="${esc(d.role)}" data-phone="${esc(d.phone)}" style="padding:10px 13px;text-align:left"><div><div class="t2" style="font-size:14px">${esc(d.name)}</div><div class="cp">${esc([d.role, d.phone].filter(Boolean).join(' · '))}</div></div>${pill(t('Send'), 'ac')}</button>`).join('')}</div>` : ''}`);
};

sheets.cThing = () => {
  const things = D.things().slice(0, 14);
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Share home item'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div style="margin-top:10px;display:flex;flex-direction:column;gap:7px;max-height:55vh;overflow:auto">${things.length ? things.map((th) => `<button type="button" class="gl card s row2" data-a="cThingSend" data-id="${th.id}" style="padding:10px 13px;text-align:left"><div style="min-width:0;flex:1"><div class="t2" style="font-size:14px">📦 ${esc(th.d.name)}</div><div class="cp">${esc(D.whereIs(th))}</div></div>${pill(t('Send'), 'ac')}</button>`).join('') : empty('home', t('No items saved yet'))}</div>`);
};

sheets.cForward = (sh) => {
  const threads = CS.threadList();
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Forward message to…'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div style="margin-top:12px;display:flex;flex-direction:column;gap:8px">${threads.map((th) => `<button type="button" class="gl card s row2" data-a="cForwardGo" data-id="${sh.id}" data-tk="${esc(th.key)}" style="padding:11px 14px;text-align:left"><div><div class="t2" style="font-size:14.5px">${esc(th.title)}</div><div class="cp" style="font-size:11.5px">${esc(th.kind === 'dm' ? t('Private 1-on-1') : th.kind === 'self' ? t('Notes') : t('Family Group'))}</div></div>${pill(t('Forward'), 'ac')}</button>`).join('')}</div>`);
};

sheets.cCall = (sh) => {
  const tk = rt.thread || 'family';
  // Anyone who knows a public call room's name can walk in, so the name is random and cannot be worked out from anything the app shows.
  sh.room = sh.room || 'Loci-' + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const roomSlug = sh.room;
  const callUrl = `https://meet.jit.si/${roomSlug}`;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Voice & Video Call'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:4px">${esc(t('Start an instant private browser video/voice room and drop a 1-tap Join button into {t}.', { t: threadTitle(tk) }))}</div>
    <div style="display:flex;flex-direction:column;gap:9px;margin-top:14px">
      <button class="btn ac w" data-a="cStartCall" data-video="1" data-url="${esc(callUrl)}" type="button">📹 ${esc(t('Start Video Call & Notify Chat'))}</button>
      <button class="btn g w" data-a="cStartCall" data-video="0" data-url="${esc(callUrl)}#config.startWithVideoMuted=true" type="button">📞 ${esc(t('Start Voice Call & Notify Chat'))}</button>
    </div>`);
};

sheets.cInfo = () => {
  const tk = rt.thread || 'family';
  const tab = F('ci_tab', 'info');
  const meta = CS.chatMeta(tk);
  const msgs = CS.threadMessages(tk);
  const wp = CS.getWallpaper();
  const muted = CS.isMuted(tk);

  let body = '';
  if (tab === 'info') {
    body = `<div class="lbl" style="margin-top:14px">⏳ ${esc(t('Disappearing messages'))}</div>
      <div class="stripe" style="margin-top:6px">${CS.DISAPPEAR_OPTS.map(([sec, l]) => `<button type="button" class="chip ${(meta.disappearSec || 0) === sec ? 'on' : ''}" data-a="cSetDisappear" data-sec="${sec}" style="height:30px;padding:0 11px;font-size:12px">${esc(t(l))}</button>`).join('')}</div>

      <div class="lbl" style="margin-top:14px">🎨 ${esc(t('Chat wallpaper'))}</div>
      <div class="stripe" style="margin-top:6px">${CS.WALLPAPERS.map(([k, l, bg]) => `<button type="button" class="chip ${wp === k ? 'on' : ''}" data-a="cSetWallpaper" data-v="${k}" style="height:30px;padding:0 11px;font-size:12px"><span style="width:12px;height:12px;border-radius:50%;background:${bg};border:1px solid rgba(0,0,0,.15);display:inline-block"></span> ${esc(t(l))}</button>`).join('')}</div>

      <div class="lbl" style="margin-top:14px">🔕 ${esc(t('Mute notifications'))}</div>
      <div class="stripe" style="margin-top:6px">
        <button type="button" class="chip ${!muted ? 'on' : ''}" data-a="cSetMute" data-h="0" style="height:30px;padding:0 11px;font-size:12px">${esc(t('Unmuted'))}</button>
        <button type="button" class="chip" data-a="cSetMute" data-h="8" style="height:30px;padding:0 11px;font-size:12px">${esc(t('8 hours'))}</button>
        <button type="button" class="chip" data-a="cSetMute" data-h="168" style="height:30px;padding:0 11px;font-size:12px">${esc(t('1 week'))}</button>
        <button type="button" class="chip" data-a="cSetMute" data-h="-1" style="height:30px;padding:0 11px;font-size:12px">${esc(t('Always'))}</button>
      </div>

      <div class="row" style="gap:8px;margin-top:16px">
        <button class="btn s g" data-a="cExportTxt" type="button" style="flex:1">${icon('upl', 14, 2)} ${esc(t('Export chat (.txt)'))}</button>
      </div>`;
  } else if (tab === 'media') {
    const photos = msgs.filter((m) => m.d?.k === 'photo' && !m.d.viewOnce);
    const docs = msgs.filter((m) => m.d?.k === 'file');
    const links = msgs.filter((m) => m.d?.k === 'loc' || m.d?.k === 'call' || (m.d?.k === 'text' && /https?:\/\//i.test(m.d.t || '')));
    body = `<div class="lbl" style="margin-top:12px">${esc(t('Photos ({n})', { n: photos.length }))}</div>
      ${photos.length ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px">${photos.slice(-12).reverse().map((m) => `<button type="button" data-a="cOpenPhoto" data-blob="${esc(m.d.blob)}" data-aud="${esc(m.d.aud || CS.threadAud(tk))}" data-cap="${esc(m.d.cap || '')}" style="border:0;padding:0;background:none"><img data-blob="${esc(m.d.blob)}" data-aud="${esc(m.d.aud || CS.threadAud(tk))}" alt="" style="width:100%;height:78px;object-fit:cover;border-radius:12px"></button>`).join('')}</div>` : `<div class="cp" style="margin-top:4px">${esc(t('No photos yet.'))}</div>`}
      <div class="lbl" style="margin-top:14px">${esc(t('Documents ({n})', { n: docs.length }))}</div>
      ${docs.length ? `<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">${docs.slice(-10).reverse().map((m) => `<button type="button" class="gl card s row2" data-a="cDownloadFile" data-blob="${esc(m.d.blob)}" data-aud="${esc(m.d.aud || CS.threadAud(tk))}" data-name="${esc(m.d.name || 'file')}" data-mime="${esc(m.d.mime || 'application/octet-stream')}" style="padding:9px 12px;text-align:left"><span class="t2" style="font-size:13.5px">📄 ${esc(m.d.name)}</span><span class="cp">⬇</span></button>`).join('')}</div>` : `<div class="cp" style="margin-top:4px">${esc(t('No documents yet.'))}</div>`}
      <div class="lbl" style="margin-top:14px">${esc(t('Shared links & maps ({n})', { n: links.length }))}</div>
      ${links.length ? `<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">${links.slice(-8).reverse().map((m) => `<button type="button" class="gl card s row2" data-a="cJumpClose" data-id="${m.id}" style="padding:9px 12px;text-align:left"><span class="cp" style="color:var(--kh-ink);font-weight:600">${esc(CS.previewOf(m.d))}</span><span class="cp">${esc(clock(m.ts))}</span></button>`).join('')}</div>` : `<div class="cp" style="margin-top:4px">${esc(t('No shared links yet.'))}</div>`}`;
  } else {
    const starred = msgs.filter((m) => m.starred);
    body = `<div style="margin-top:12px;display:flex;flex-direction:column;gap:8px;max-height:55vh;overflow:auto">${starred.length ? starred.slice().reverse().map((m) => `<button type="button" class="gl card s" data-a="cJumpClose" data-id="${m.id}" style="padding:11px 13px;text-align:left"><div class="row2"><span class="cp" style="font-weight:700;color:var(--kh-ac)">★ ${esc(m.u === S.me?.id ? t('You') : firstName(m.u))}</span><span class="cp">${esc(relDay(m.ts))}</span></div><div class="t2" style="font-size:14px;margin-top:3px">${esc(CS.previewOf(m.d))}</div></button>`).join('') : empty('star', t('No starred messages'), t('Tap any message and choose Star to bookmark important info.'))}</div>`;
  }

  return sheetFrame(`<div class="row2"><div class="t1">${esc(threadTitle(tk))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div style="margin-top:10px">${seg('ci_tab', [['info', t('Settings')], ['media', t('Media & Docs')], ['starred', t('Starred')]], 'info')}</div>
    ${body}`);
};

// =========================================================================
// ACTIONS
// =========================================================================
Object.assign(A, {
  cAssistAsk: async (d) => {
    await CS.sendToThread(rt.thread || 'family', { k: 'text', t: `@${d.name} ${t('can you get her? It is on your way.')}` });
  },
  cAssistIllGo: async (d) => {
    const etaPart = d.eta ? ` ${d.eta},` : '';
    await CS.sendToThread(rt.thread || 'family', { k: 'text', t: `✓ Pickup set for${etaPart} ${d.name}` });
  },
  cSwitchThread: (d) => {
    rt.thread = d.tk || 'family';
    rt.replyTo = null; rt.editId = null; rt.emojiOpen = false; rt.pinIdx = 0;
    setF('c_txt', CS.getDraft(rt.thread));
    CS.markThreadRead(rt.thread);
    emit();
  },
  cDraftLive: () => {
    const inp = document.getElementById('f_c_txt');
    const val = inp ? inp.value : F('c_txt', '');
    setF('c_txt', val);
    const nowHas = val.trim().length > 0;
    const prevMent = !!rt._draftMent;
    const nowMent = /(?:^|\s)@[A-Za-z0-9_]*$/.test(val);
    rt._draftHasText = nowHas;
    rt._draftMent = nowMent;
    const micBtn = document.getElementById('kh_c_mic');
    if (micBtn) micBtn.style.display = nowHas ? 'none' : 'inline-flex';
    CS.setDraft(rt.thread, val);
    CS.notifyTyping(rt.thread, nowHas);
    // Never destroy focused input on regular typing — only re-render when @mention popup toggles!
    if (prevMent !== nowMent || nowMent) {
      emit();
      setTimeout(() => {
        const el = document.getElementById('f_c_txt');
        if (el) { el.focus(); try { el.setSelectionRange(val.length, val.length); } catch {} }
      }, 20);
    }
  },
  cSendText: async () => {
    const inp = document.getElementById('f_c_txt');
    const txt = String(inp ? inp.value : F('c_txt', '')).trim();
    if (!txt) return;
    if (inp) inp.value = '';
    const tk = rt.thread || 'family';
    if (rt.editId) {
      const eid = rt.editId;
      rt.editId = null;
      setF('c_txt', '');
      CS.setDraft(tk, '');
      await CS.editMessage(tk, eid, txt);
      toast(t('Message edited'));
      emit();
      return;
    }
    const payload = { k: 'text', t: txt };
    if (rt.replyTo) payload.replyTo = { ...rt.replyTo };
    rt.replyTo = null;
    rt.emojiOpen = false;
    setF('c_txt', '');
    CS.setDraft(tk, '');
    emit();
    try {
      await CS.sendToThread(tk, payload);
    } catch {
      setF('c_txt', txt);
      toast(t('Offline — could not send right now'));
    }
  },
  cToggleEmoji: () => { rt.emojiOpen = !rt.emojiOpen; emit(); },
  cEmojiTab: (d) => { rt.emojiTab = d.v || 'emoji'; emit(); },
  cAddEmoji: (d) => {
    const next = (F('c_txt', '') || '') + (d.em || '');
    setF('c_txt', next);
    CS.setDraft(rt.thread, next);
    emit();
  },
  cSendSticker: async (d) => {
    const st = CS.STICKERS.find((x) => x.id === d.sid);
    if (!st) return;
    rt.emojiOpen = false;
    const payload = { k: 'sticker', emoji: st.emoji, label: st.label, bg: st.bg, fg: st.fg };
    if (rt.replyTo) { payload.replyTo = { ...rt.replyTo }; rt.replyTo = null; }
    emit();
    await CS.sendToThread(rt.thread, payload).catch(() => toast(t('Could not send sticker')));
  },
  cPickMention: (d) => {
    const cur = F('c_txt', '');
    const next = cur.replace(/@[A-Za-z0-9_]*$/, `@${d.n} `);
    setF('c_txt', next);
    CS.setDraft(rt.thread, next);
    emit();
    setTimeout(() => document.getElementById('f_c_txt')?.focus?.(), 30);
  },
  cCancelCtx: () => {
    if (rt.editId) { rt.editId = null; setF('c_txt', ''); CS.setDraft(rt.thread, ''); }
    rt.replyTo = null;
    emit();
  },
  cToggleSearch: () => { rt.searchOpen = !rt.searchOpen; rt.searchIdx = 0; if (!rt.searchOpen) setF('c_sq', ''); emit(); },
  cSearchLive: () => { rt.searchIdx = 0; emit(); },
  cSearchNav: (d) => {
    const tk = rt.thread || 'family', q = F('c_sq', '').trim().toLowerCase();
    const hits = CS.threadMessages(tk).filter((m) => (m.d.k === 'text' && (m.d.t || '').toLowerCase().includes(q)) || CS.previewOf(m.d).toLowerCase().includes(q));
    if (!hits.length) return;
    rt.searchIdx = (rt.searchIdx + parseInt(d.d || '1', 10) + hits.length) % hits.length;
    rt.scrollTarget = hits[rt.searchIdx].id;
    emit();
  },
  cLoadMore: async () => {
    const oldest = S.msgs[0]?.ts;
    if (!oldest) return;
    await loadMessages(oldest).catch(() => toast(t('Could not load older messages')));
  },
  cMsgMenu: (d) => { openSheet('cMsgAct', { id: d.id }); },
  cReact: async (d) => { await CS.toggleReaction(rt.thread, d.id, d.em); },
  cReactSheet: async (d) => { closeSheet(); await CS.toggleReaction(rt.thread, d.id, d.em); },
  cReplyStart: (d) => {
    const m = CS.threadMessages(rt.thread).find((x) => x.id === d.id);
    closeSheet();
    if (!m) return;
    rt.replyTo = { id: m.id, u: m.u, preview: CS.previewOf(m.d), k: m.d?.k };
    rt.editId = null;
    emit();
    setTimeout(() => document.getElementById('f_c_txt')?.focus?.(), 50);
  },
  cEditStart: (d) => {
    const m = CS.threadMessages(rt.thread).find((x) => x.id === d.id);
    closeSheet();
    if (!m || m.d?.k !== 'text') return;
    rt.editId = m.id;
    rt.replyTo = null;
    setF('c_txt', m.d.t || '');
    emit();
    setTimeout(() => document.getElementById('f_c_txt')?.focus?.(), 50);
  },
  cCopyMsg: async (d) => {
    const m = CS.threadMessages(rt.thread).find((x) => x.id === d.id);
    closeSheet();
    if (!m) return;
    try { await navigator.clipboard.writeText(m.d?.t || CS.previewOf(m.d)); toast(t('Copied')); } catch {}
  },
  cStarMsg: (d) => { closeSheet(); const on = CS.toggleStar(d.id); toast(on ? t('Starred') : t('Unstarred')); },
  cPinMsg: async (d) => {
    const m = CS.threadMessages(rt.thread).find((x) => x.id === d.id);
    closeSheet();
    if (!m) return;
    const on = await CS.togglePinMessage(rt.thread, m);
    toast(on ? t('Pinned to top of chat') : t('Unpinned'));
  },
  cUnpinDirect: async (d) => {
    const m = CS.threadMessages(rt.thread).find((x) => x.id === d.id) || { id: d.id, d: {} };
    await CS.togglePinMessage(rt.thread, m);
    toast(t('Unpinned'));
  },
  cPinJump: (d) => {
    const pins = CS.chatMeta(rt.thread).pins || [];
    rt.scrollTarget = d.id;
    if (pins.length > 1) rt.pinIdx = (rt.pinIdx + 1) % pins.length;
    emit();
  },
  cJumpMsg: (d) => { rt.scrollTarget = d.id; emit(); },
  cJumpClose: (d) => { closeSheet(); rt.scrollTarget = d.id; emit(); },
  cMsgInfoOpen: (d) => { openSheet('cMsgInfo', { id: d.id }); },
  cToSmartAdd: (d) => {
    const m = CS.threadMessages(rt.thread).find((x) => x.id === d.id);
    closeSheet();
    if (m && A.smartAddOpen) A.smartAddOpen({ q: m.d?.t || CS.previewOf(m.d) });
  },
  cDelMe: (d) => { closeSheet(); CS.deleteForMe(d.id); toast(t('Deleted for you')); },
  cDelAll: async (d) => { closeSheet(); await CS.deleteForEveryone(rt.thread, d.id); toast(t('Deleted for everyone')); },
  cForwardOpen: (d) => { openSheet('cForward', { id: d.id }); },
  cForwardGo: async (d) => {
    const m = CS.threadMessages(rt.thread).find((x) => x.id === d.id);
    closeSheet();
    if (!m) return;
    const copy = structuredClone(m.d || {});
    delete copy.replyTo;
    delete copy.editedAt;
    copy.forwarded = true;
    await CS.sendToThread(d.tk || 'family', copy);
    toast(t('Forwarded!'));
  },

  // Attachments
  cAttachOpen: () => openSheet('cAttach'),
  cPhotoPick: async () => {
    closeSheet();
    const file = await pickFile('image/*', 'environment');
    if (!file) return;
    try {
      const bytes = await shrinkImage(file);
      rt.pendingPhoto = { bytes, url: URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) };
      resetF({ ...S.ui.f, cp_cap: '', cp_vo: false });
      openSheet('cPhotoSend');
    } catch (e) { toast(e?.message || t('Could not read photo')); }
  },
  cPhotoCancel: () => {
    if (rt.pendingPhoto?.url) URL.revokeObjectURL(rt.pendingPhoto.url);
    rt.pendingPhoto = null;
    closeSheet();
  },
  cPhotoConfirm: async () => {
    const ph = rt.pendingPhoto;
    if (!ph) return;
    const cap = F('cp_cap', '').trim(), viewOnce = !!F('cp_vo', false);
    const tk = rt.thread || 'family', aud = CS.threadAud(tk);
    rt.pendingPhoto = null;
    closeSheet();
    toast(t('Encrypting & sending photo…'));
    try {
      const blob = await putBlob(ph.bytes, aud);
      const payload = { k: 'photo', blob, aud, cap, viewOnce };
      if (rt.replyTo) { payload.replyTo = { ...rt.replyTo }; rt.replyTo = null; }
      await CS.sendToThread(tk, payload);
    } catch (e) { toast(e?.message || t('Could not send photo')); }
    finally { URL.revokeObjectURL(ph.url); }
  },
  cOpenPhoto: async (d) => {
    try {
      const url = await blobUrl(d.blob, d.aud || 'home');
      rt.lightbox = { url, cap: d.cap || '', viewOnce: false, name: 'loci-photo.jpg' };
      emit();
    } catch { toast(t('Could not open photo')); }
  },
  cOpenViewOnce: async (d) => {
    try {
      const url = await blobUrl(d.blob, d.aud || 'home');
      rt.lightbox = { url, cap: t('View once — closes permanently after viewing'), viewOnce: true };
      await CS.markViewOnceOpened(rt.thread, d.id);
      emit();
    } catch { toast(t('Could not open photo')); }
  },
  cCloseLightbox: () => { rt.lightbox = null; emit(); },

  cFilePick: async () => {
    closeSheet();
    const file = await pickFile('*/*');
    if (!file) return;
    if (file.size > 1500000) { toast(t('File must be under 1.5 MB')); return; }
    const tk = rt.thread || 'family', aud = CS.threadAud(tk);
    toast(t('Encrypting & sending document…'));
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const blob = await putBlob(bytes, aud);
      await CS.sendToThread(tk, { k: 'file', blob, aud, name: file.name, size: file.size, mime: file.type || 'application/octet-stream' });
    } catch (e) { toast(e?.message || t('Could not send file')); }
  },
  cDownloadFile: async (d) => {
    try {
      const url = await blobUrl(d.blob, d.aud || 'home', d.mime || 'application/octet-stream');
      const a = document.createElement('a');
      a.href = url; a.download = d.name || 'document'; a.click();
    } catch { toast(t('Could not download document')); }
  },

  // Voice Note Recorder & Player
  cRecStart: async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast(t('Voice notes are not supported in this browser'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      rt.recStream = stream; rt.mediaRec = mr; rt.recChunks = []; rt.recOn = true; rt.recSec = 0;
      mr.ondataavailable = (ev) => { if (ev.data?.size) rt.recChunks.push(ev.data); };
      mr.start(250);
      rt.recTimer = setInterval(() => { rt.recSec++; emit(); if (rt.recSec >= 120) A.cRecSend(); }, 1000);
      emit();
    } catch { toast(t('Allow microphone permission to record voice notes')); }
  },
  cRecCancel: () => {
    clearInterval(rt.recTimer);
    try { rt.mediaRec?.stop(); } catch {}
    rt.recStream?.getTracks?.().forEach((tr) => tr.stop());
    rt.recOn = false; rt.recSec = 0; rt.recChunks = []; rt.mediaRec = null; rt.recStream = null;
    emit();
  },
  cRecSend: async () => {
    if (!rt.recOn || !rt.mediaRec) return;
    clearInterval(rt.recTimer);
    const dur = Math.max(1, rt.recSec);
    const mr = rt.mediaRec, stream = rt.recStream;
    const tk = rt.thread || 'family', aud = CS.threadAud(tk);
    rt.recOn = false; rt.recSec = 0; emit();
    await new Promise((resolve) => {
      mr.onstop = resolve;
      try { mr.stop(); } catch { resolve(); }
    });
    stream?.getTracks?.().forEach((tr) => tr.stop());
    const mime = mr.mimeType || 'audio/webm';
    const blobData = new Blob(rt.recChunks, { type: mime });
    rt.recChunks = []; rt.mediaRec = null; rt.recStream = null;
    if (blobData.size < 200 || blobData.size > 1500000) { toast(t('Voice note too short or too large')); return; }
    try {
      const bytes = new Uint8Array(await blobData.arrayBuffer());
      const blob = await putBlob(bytes, aud);
      const payload = { k: 'voice', blob, aud, dur, mime };
      if (rt.replyTo) { payload.replyTo = { ...rt.replyTo }; rt.replyTo = null; }
      await CS.sendToThread(tk, payload);
    } catch { toast(t('Could not send voice note')); }
  },
  cPlayVoice: async (d) => {
    if (rt.playId === d.id && rt.audioEl) {
      rt.audioEl.pause();
      rt.playId = null; rt.playPct = 0; emit();
      return;
    }
    if (rt.audioEl) { try { rt.audioEl.pause(); } catch {} }
    try {
      const url = await blobUrl(d.blob, d.aud || 'home', d.mime || 'audio/webm');
      const a = new Audio(url);
      a.playbackRate = rt.playSpeed;
      rt.audioEl = a; rt.playId = d.id; rt.playPct = 2; rt.playCurSec = 0;
      a.ontimeupdate = () => {
        if (rt.playId !== d.id) return;
        rt.playCurSec = a.currentTime || 0;
        rt.playPct = a.duration ? Math.min(100, Math.round((a.currentTime / a.duration) * 100)) : 50;
        emit();
      };
      a.onended = () => { if (rt.playId === d.id) { rt.playId = null; rt.playPct = 0; emit(); } };
      await a.play();
      emit();
    } catch { toast(t('Could not play voice note')); }
  },
  cVoiceSpeed: () => {
    rt.playSpeed = rt.playSpeed === 1 ? 1.5 : rt.playSpeed === 1.5 ? 2 : 1;
    if (rt.audioEl) rt.audioEl.playbackRate = rt.playSpeed;
    emit();
  },

  // Polls, Location, Contacts, Things, Calls, Info
  cPollOpen: () => { resetF({ ...S.ui.f, cpl_q: '', cpl_opts: '', cpl_multi: false }); openSheet('cPoll'); },
  cPollSend: async () => {
    const q = F('cpl_q', '').trim(), opts = F('cpl_opts', '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 8);
    if (!q || opts.length < 2) { toast(t('Enter a question and at least 2 options')); return; }
    closeSheet();
    await CS.sendToThread(rt.thread, { k: 'poll', q, opts, multi: !!F('cpl_multi', false) });
  },
  cVotePoll: async (d) => { await CS.voteChatPoll(rt.thread, d.id, parseInt(d.idx, 10), d.multi === '1'); },
  cShareLoc: async () => {
    closeSheet();
    let pos = L.myPos();
    if ((!pos || pos.lat == null) && navigator.geolocation) {
      toast(t('Getting current GPS…'));
      try {
        const p = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 4500 }));
        const lat = +p.coords.latitude.toFixed(5), lng = +p.coords.longitude.toFixed(5);
        const geo = await L.reverseGeocode(lat, lng).catch(() => null);
        pos = { lat, lng, place: geo?.place || t('Current location'), area: geo?.area || '' };
      } catch {}
    }
    if (!pos || pos.lat == null) { toast(t('Allow location access to share your spot')); return; }
    await CS.sendToThread(rt.thread, { k: 'loc', lat: pos.lat, lng: pos.lng, place: pos.place || t('Current location'), area: pos.area || '' });
  },
  cContactOpen: () => { resetF({ ...S.ui.f, cc_name: '', cc_phone: '', cc_role: '' }); openSheet('cContact'); },
  cContactSend: async () => {
    const name = F('cc_name', '').trim(), phone = F('cc_phone', '').trim(), role = F('cc_role', '').trim();
    if (!name) { toast(t('Enter contact name')); return; }
    closeSheet();
    await CS.sendToThread(rt.thread, { k: 'contact', name, phone, role });
  },
  cContactQuick: async (d) => { closeSheet(); await CS.sendToThread(rt.thread, { k: 'contact', name: d.name, role: d.role, phone: d.phone }); },
  cThingOpen: () => openSheet('cThing'),
  cThingSend: async (d) => {
    const th = D.thingById(d.id);
    closeSheet();
    if (!th) return;
    await CS.sendToThread(rt.thread, { k: 'thing', thingId: th.id, name: th.d.name, where: D.whereIs(th) });
  },
  cCallOpen: () => openSheet('cCall'),
  cStartCall: async (d) => {
    if (!d.url || !/^https:\/\//i.test(d.url)) return;
    const isVid = d.video === '1';
    closeSheet();
    await CS.sendToThread(rt.thread, { k: 'call', video: isVid, label: isVid ? t('Family Video Call') : t('Family Voice Call'), url: d.url });
    window.open(d.url, '_blank', 'noopener,noreferrer');
  },
  cInfoOpen: () => {
    setF('ci_tab', 'info');
    openSheet('cInfo');
    setTimeout(() => {
      document.querySelectorAll('.sheet img[data-blob]').forEach(async (im) => {
        try { im.src = await blobUrl(im.dataset.blob, im.dataset.aud || 'home'); } catch {}
      });
    }, 60);
  },
  cSetDisappear: async (d) => { await CS.setDisappearTimer(rt.thread, parseInt(d.sec || '0', 10)); toast(t('Disappearing timer updated')); },
  cSetWallpaper: (d) => { CS.setWallpaper(d.v); },
  cSetMute: (d) => { CS.setMute(rt.thread, parseInt(d.h || '0', 10)); toast(t('Mute setting updated')); },
  cExportTxt: () => {
    saveFile(`loci-chat-${rt.thread.replace(/[^a-z0-9]/gi, '_')}.txt`, CS.exportChatTranscript(rt.thread));
    toast(t('Chat transcript downloaded'));
  },
});

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => { if (rt.recOn && !(location.hash || '').startsWith('#/chat')) A.cRecCancel(); });
}

if (typeof window !== 'undefined' && !window.__khChatHooks) {
  window.__khChatHooks = true;
  window.addEventListener('kh:presence', () => {
    if (!(location.hash || '').startsWith('#/chat')) return;
    const sub = document.getElementById('kh_chat_sub');
    if (!sub) return;
    const tk = rt.thread || 'family';
    const names = CS.whoIsTyping(tk);
    if (names.length) {
      sub.innerHTML = `<span style="color:#FF5A1F;font-weight:800">${esc(names.join(', '))} ${esc(t('typing'))}<span class="kh-typing-dots"><i></i><i></i><i></i></span></span>`;
    } else if (tk === 'family') {
      sub.textContent = activeMembers().map((m) => m.name.split(' ')[0]).join(', ');
    } else if (tk === 'self') {
      sub.textContent = t('Private notes · Only you');
    } else if (tk.startsWith('dm:')) {
      const dm = memberById(tk.slice(3));
      sub.innerHTML = dm && S.online.has(dm.id)
        ? `<span style="color:#FF5A1F;font-weight:700">● ${esc(t('Online'))}</span> · ${esc(t('Private E2EE'))}`
        : esc(t('Private 1-on-1 E2EE'));
    }
  });

  // Mobile keyboard-aware viewport sizing (fixes input hidden behind keyboard/nav on iPhone & Android!)
  const syncKbViewport = () => {
    const vv = window.visualViewport;
    if (!vv) return;
    const kbOpen = (window.innerHeight - vv.height) > 130;
    document.body.classList.toggle('kh-kb-open', kbOpen);
    const shell = document.querySelector('.kh-chat-shell');
    if (shell) {
      if (kbOpen) {
        shell.style.setProperty('--kh-vvh', `${Math.max(260, Math.round(vv.height))}px`);
        const feed = document.getElementById('kh_chat_feed');
        if (feed) feed.scrollTop = feed.scrollHeight;
      } else {
        shell.style.removeProperty('--kh-vvh');
      }
    }
  };
  window.visualViewport?.addEventListener('resize', syncKbViewport, { passive: true });
  document.addEventListener('focusin', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      setTimeout(syncKbViewport, 120);
    }
  });
  document.addEventListener('focusout', () => setTimeout(syncKbViewport, 120));
}
