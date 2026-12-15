// Tell the home's live room that something changed. Best effort: a missed hint is fixed on the next sync.
export async function notifyHub(env, homeId, obj, ctx) {
  const p = (async () => { try { await env.HUB.get(env.HUB.idFromName(homeId)).fetch('https://hub/notify', { method: 'POST', body: JSON.stringify(obj) }); } catch (e) { console.warn('hub notify', e.message); } })();
  if (ctx?.waitUntil) ctx.waitUntil(p); else await p;
}
