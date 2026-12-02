// English is the source text. Hindi is looked up by the English sentence, so a missing line just stays English.
import { HI } from './hi.js';
let lang = 'en';
export const setLang = (l) => { lang = l === 'hi' ? 'hi' : 'en'; document.documentElement.lang = lang; };
export const getLang = () => lang;
export function t(s, v) {
  let out = (lang === 'hi' && HI[s]) || s;
  if (v) out = out.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));
  return out;
}
