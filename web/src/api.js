export const net = { base: (typeof window !== 'undefined' && window.KAHAN_API) || '', token: null };
export class ApiError extends Error {
  constructor(status, body) { super(body?.error || (status === 0 ? 'You are offline. This will work again when you are back online.' : 'Something went wrong')); this.status = status; this.body = body || {}; this.plan = body?.plan; }
}
export async function api(method, path, body, o = {}) {
  let r;
  try {
    r = await fetch(net.base + path, {
      method, headers: { ...(net.token ? { authorization: 'Bearer ' + net.token } : {}), ...(body !== undefined && !o.raw ? { 'content-type': 'application/json' } : {}), ...(o.headers || {}) },
      body: o.raw ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch { throw new ApiError(0, {}); }
  if (o.bytes && r.ok) return new Uint8Array(await r.arrayBuffer());
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && net.token) window.dispatchEvent(new Event('kh:signedout'));
  if (!r.ok) throw new ApiError(r.status, j);
  return j;
}
export const wsUrl = (hid) => (net.base || location.origin).replace(/^http/, 'ws') + `/api/homes/${hid}/ws?token=${encodeURIComponent(net.token)}`;
