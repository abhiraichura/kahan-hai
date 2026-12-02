// One-time and every-deploy setup on Cloudflare: find or create the database, write its id into wrangler.toml,
// and bring its tables up to date. Safe to run again and again. Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const NAME = 'kahanhai', toml = new URL('../wrangler.toml', import.meta.url).pathname;
const run = (args, o = {}) => { const r = spawnSync('npx', ['--no-install', 'wrangler', ...args], { encoding: 'utf8', env: process.env, ...o }); return r; };
if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID) { console.error('Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID first (see README, step 3).'); process.exit(1); }
const find = () => { const r = run(['d1', 'list', '--json']); if (r.status !== 0) { console.error(r.stdout, r.stderr); process.exit(1); } try { return JSON.parse(r.stdout).find((d) => d.name === NAME)?.uuid; } catch { console.error('Could not read the list of databases:\n' + r.stdout); process.exit(1); } };
let id = find();
if (!id) { console.log(`Creating the database "${NAME}"…`); const c = run(['d1', 'create', NAME]); if (c.status !== 0) { console.error(c.stdout, c.stderr); process.exit(1); } id = find(); }
if (!id) { console.error('The database was not found after creating it.'); process.exit(1); }
let t = readFileSync(toml, 'utf8');
t = t.replace(/(database_id\s*=\s*")[^"]*(")/, `$1${id}$2`); writeFileSync(toml, t);
console.log(`Database "${NAME}" is ${id}. Bringing its tables up to date…`);
const m = run(['d1', 'migrations', 'apply', NAME, '--remote'], { input: 'y\n' });
process.stdout.write(m.stdout || ''); if (m.status !== 0) { process.stderr.write(m.stderr || ''); process.exit(1); }
console.log('Database ready.');
