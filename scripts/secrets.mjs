// Sends the optional secrets you added in GitHub (sign-in SMS, Razorpay, …) to the Worker. Does nothing if you added none.
import { spawnSync } from 'node:child_process';
const NAMES = ['TWILIO_SID', 'TWILIO_TOKEN', 'TWILIO_FROM', 'TWILIO_MESSAGING_SID', 'MSG91_AUTHKEY', 'MSG91_TEMPLATE_ID', 'OTP_WEBHOOK_URL', 'OTP_WEBHOOK_TOKEN', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'PEPPER', 'VAPID_PUBLIC', 'VAPID_PRIVATE_JWK', 'PUSH_SUBJECT'];
const found = Object.fromEntries(NAMES.filter((n) => (process.env[n] || '').trim()).map((n) => [n, process.env[n].trim()]));
if (!Object.keys(found).length) { console.log('No extra secrets to send.'); process.exit(0); }
const r = spawnSync('npx', ['--no-install', 'wrangler', 'secret', 'bulk'], { input: JSON.stringify(found), encoding: 'utf8', env: process.env });
process.stdout.write(r.stdout || ''); if (r.status !== 0) { process.stderr.write(r.stderr || ''); process.exit(1); }
console.log('Sent: ' + Object.keys(found).join(', '));
