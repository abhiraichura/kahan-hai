// Converts raw http(s):// links in rendered views & chat messages into clean tappable buttons.
// Never exposes raw https:// URLs anywhere in the UI; safely skips HTML attributes, <a/button/input/textarea/script/style>.
import { views, sheets } from './ui.js';
import { t } from './i18n.js';
import { esc } from './util.js';

const LABELED_URL_RE = /(?:(?:🗺️\s*)?(?:Open\s+Google\s+Maps\s*:?\s*)|(?:🧭\s*)?(?:Live\s+(?:link|map(?:\s*(?:&amp;|&)\s*ETA)?(?:\s*\(no app needed\))?)\s*:?\s*)|🗺️\s+)?(https?:\/\/[^\s<>"']+)/gi;

function splitTrailingPunct(url) {
  let u = url, trail = '';
  while (/[.,;:!?)\]]$/.test(u)) {
    trail = u.slice(-1) + trail;
    u = u.slice(0, -1);
  }
  return { url: u, trail };
}

function classifyUrlButton(escapedUrl) {
  const decoded = escapedUrl.replace(/&amp;/g, '&').toLowerCase();
  if (/google\.com\/maps|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps/.test(decoded)) {
    return { cls: 'kh-url-btn kh-url-map', label: `🗺️ ${t('Open Google Maps')}` };
  }
  if (/\/w\/[a-z0-9_-]{8,}/i.test(decoded)) {
    return { cls: 'kh-url-btn kh-url-live', label: `🧭 ${t('Live Link')}` };
  }
  if (/\/join\/|#\/join\//i.test(decoded)) {
    return { cls: 'kh-url-btn kh-url-live', label: `🏠 ${t('Open Invite')}` };
  }
  if (/wikipedia\.org/.test(decoded)) {
    return { cls: 'kh-url-btn', label: `📖 ${t('Read Article')}` };
  }
  if (/wa\.me|whatsapp\.com/.test(decoded)) {
    return { cls: 'kh-url-btn kh-url-live', label: `💬 ${t('Open WhatsApp')}` };
  }
  return { cls: 'kh-url-btn', label: `🔗 ${t('Open Link')}` };
}

export function replaceRawUrlsWithButtons(textChunk) {
  if (!textChunk || (!textChunk.includes('http://') && !textChunk.includes('https://'))) return textChunk;
  const isSosChunk = /🚨\s*EMERGENCY\s*SOS/i.test(textChunk);
  let addedSosBtn = false;
  let out = textChunk.replace(LABELED_URL_RE, (full, rawUrl) => {
    const { url, trail } = splitTrailingPunct(rawUrl);
    if (!url || url.length < 10) return full;
    const meta = classifyUrlButton(url);
    const mapBtn = `<a class="${meta.cls}" href="${url}" target="_blank" rel="noopener noreferrer">${esc(meta.label)}</a>`;
    if (isSosChunk && !addedSosBtn && meta.cls.includes('kh-url-map')) {
      addedSosBtn = true;
      return `${mapBtn}<button type="button" class="kh-url-btn kh-url-sos" data-a="goto" data-to="emergency">🚨 ${esc(t('Open SOS'))}</button>${trail}`;
    }
    return `${mapBtn}${trail}`;
  });
  out = out.replace(/(\(\s*)<a class="kh-url-btn/g, '<a class="kh-url-btn').replace(/<\/a>\s*\)/g, '</a>');
  out = out.replace(/[·•]\s*(<a class="kh-url-btn)/g, ' $1');
  return out;
}

export function linkifyHtmlToButtons(html) {
  if (typeof html !== 'string' || (!html.includes('http://') && !html.includes('https://'))) return html;
  const parts = html.split(/(<[^>]+>)/g);
  let skipTag = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p) continue;
    if (p[0] === '<') {
      const mOpen = p.match(/^<(textarea|script|style|a|button|code|pre)\b/i);
      const mClose = p.match(/^<\/(textarea|script|style|a|button|code|pre)\b/i);
      if (mOpen && !/\/>$/.test(p) && !skipTag) skipTag = mOpen[1].toLowerCase();
      else if (mClose && mClose[1].toLowerCase() === skipTag) skipTag = '';
      continue;
    }
    if (skipTag) continue;
    parts[i] = replaceRawUrlsWithButtons(p);
  }
  return parts.join('');
}

export function stripUrlsForPreview(str) {
  return String(str || '')
    .replace(/(?:🗺️\s*)?(?:Open\s+Google\s+Maps\s*:?\s*)?https?:\/\/(?:www\.)?(?:google\.com\/maps|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps)\S*/gi, '🗺️ Open Google Maps')
    .replace(/(?:🧭\s*)?(?:Live\s+(?:link|map(?:\s*&\s*ETA)?(?:\s*\(no app needed\))?)\s*:?\s*)?https?:\/\/\S*\/w\/[A-Za-z0-9_-]+\S*/gi, '🧭 Live Link')
    .replace(/https?:\/\/\S+/gi, 'Open Link')
    .replace(/\s+/g, ' ')
    .trim();
}

export function installLinkButtons() {
  for (const k of Object.keys(views)) {
    const fn = views[k];
    if (typeof fn !== 'function' || fn.__khLinkWrapped) continue;
    const wrapped = function (...args) {
      const res = fn.apply(this, args);
      if (res && typeof res.html === 'string' && (res.html.includes('http://') || res.html.includes('https://'))) {
        res.html = linkifyHtmlToButtons(res.html);
      }
      return res;
    };
    wrapped.__khLinkWrapped = true;
    views[k] = wrapped;
  }
  for (const k of Object.keys(sheets)) {
    const fn = sheets[k];
    if (typeof fn !== 'function' || fn.__khLinkWrapped) continue;
    const wrapped = function (...args) {
      const res = fn.apply(this, args);
      if (typeof res === 'string' && (res.includes('http://') || res.includes('https://'))) {
        return linkifyHtmlToButtons(res);
      }
      return res;
    };
    wrapped.__khLinkWrapped = true;
    sheets[k] = wrapped;
  }
}
