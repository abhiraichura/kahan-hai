// Sign-in codes. The channel is swappable: change OTP_PROVIDER in wrangler.toml and nothing else.
//   dev      shows the code on screen. For trying the app only. Anyone can sign in as anyone.
//   twilio   SMS or WhatsApp through Twilio. Secrets: TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM (or TWILIO_MESSAGING_SID)
//   msg91    SMS for India through MSG91. Secrets: MSG91_AUTHKEY, MSG91_TEMPLATE_ID
//   webhook  POSTs {to, code, channel, text} to OTP_WEBHOOK_URL (secret OTP_WEBHOOK_TOKEN optional). Use it to wire
//            WhatsApp Cloud API, Telegram, email, or anything else.
import { HttpError } from './util.js';

export const providerName = (env) => (env.OTP_PROVIDER || 'dev').toLowerCase();
const text = (code) => `${code} is your Kahan Hai code. It works for 10 minutes. Do not share it with anyone.`;

export async function sendOtp(env, to, code, fetcher = fetch) {
  const p = providerName(env), channel = (env.OTP_CHANNEL || 'sms').toLowerCase();
  if (p === 'dev') return { dev: true };
  let r;
  if (p === 'twilio') {
    const { TWILIO_SID: sid, TWILIO_TOKEN: tok } = env; if (!sid || !tok) throw new HttpError(500, 'Twilio is not set up on the server');
    const from = env.TWILIO_FROM, body = new URLSearchParams({ To: channel === 'whatsapp' ? 'whatsapp:' + to : to, Body: text(code) });
    if (env.TWILIO_MESSAGING_SID) body.set('MessagingServiceSid', env.TWILIO_MESSAGING_SID); else body.set('From', channel === 'whatsapp' ? 'whatsapp:' + from : from);
    r = await fetcher(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: 'POST', headers: { authorization: 'Basic ' + btoa(sid + ':' + tok), 'content-type': 'application/x-www-form-urlencoded' }, body });
  } else if (p === 'msg91') {
    if (!env.MSG91_AUTHKEY || !env.MSG91_TEMPLATE_ID) throw new HttpError(500, 'MSG91 is not set up on the server');
    const u = new URL('https://control.msg91.com/api/v5/otp'); u.search = new URLSearchParams({ template_id: env.MSG91_TEMPLATE_ID, mobile: to.replace('+', ''), authkey: env.MSG91_AUTHKEY, otp: code, otp_expiry: '10' });
    r = await fetcher(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  } else if (p === 'webhook') {
    if (!env.OTP_WEBHOOK_URL) throw new HttpError(500, 'The sign-in webhook is not set up on the server');
    r = await fetcher(env.OTP_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json', ...(env.OTP_WEBHOOK_TOKEN ? { authorization: 'Bearer ' + env.OTP_WEBHOOK_TOKEN } : {}) }, body: JSON.stringify({ to, code, channel, text: text(code) }) });
  } else throw new HttpError(500, 'Unknown OTP_PROVIDER');
  if (!r.ok) throw new HttpError(502, 'Could not send the code. Please try again in a minute.');
  return { dev: false };
}
