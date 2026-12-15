// One HomeHub per home: live chat, who is online, live places, and "something changed" hints.
// Everything it relays is already sealed on the phone. It stores chat so people who were offline catch up.
import { DurableObject } from 'cloudflare:workers';
import { pushToUser } from './push.js';
const ID = /^[\w-]{6,48}$/;

export class HomeHub extends DurableObject {
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/notify') { this.fanout(JSON.parse(await req.text())); return new Response('ok'); }
    if (req.headers.get('upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ u: req.headers.get('x-user'), h: req.headers.get('x-home'), n: 0, w: Date.now() });
    this.presence();
    return new Response(null, { status: 101, webSocket: client });
  }
  sockets() { return this.ctx.getWebSockets(); }
  online() { return [...new Set(this.sockets().map((s) => s.deserializeAttachment()?.u).filter(Boolean))]; }
  fanout(obj, except) {
    const s = JSON.stringify(obj);
    for (const ws of this.sockets()) { if (ws === except) continue; try { ws.send(s); } catch {} }
    if (obj.t === 'members' && obj.removed) for (const ws of this.sockets()) if (ws.deserializeAttachment()?.u === obj.removed) { try { ws.close(4403, 'removed'); } catch {} }
    if (obj.t === 'gone') for (const ws of this.sockets()) { try { ws.close(4404, 'gone'); } catch {} }
  }
  presence() { this.fanout({ t: 'presence', online: this.online() }); }

  async webSocketMessage(ws, data) { try { await this.onMessage(ws, data); } catch (e) { console.error("hub", e.stack || e.message); } }
  async onMessage(ws, data) {
    const a = ws.deserializeAttachment() || {}; const t = Date.now();
    if (t - a.w > 10000) { a.w = t; a.n = 0; } if (++a.n > 80) { try { ws.close(4429, 'slow down'); } catch {} return; } ws.serializeAttachment(a);
    if (typeof data !== 'string' || data.length > 60000) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    const DB = this.env.DB, u = a.u, h = a.h;
    if (m.t === 'ping') { ws.send('{"t":"pong"}'); return; }
    if (m.t === 'msg') {
      if (!ID.test(m.id || '') || typeof m.ct !== 'string' || !m.ct || m.ct.length > 40000) return;
      const ver = Math.max(1, parseInt(m.ver, 10) || 1), ts = t;
      const r = await DB.prepare('INSERT OR IGNORE INTO messages(home_id, id, sender, ts, ver, ct) VALUES (?, ?, ?, ?, ?, ?)').bind(h, m.id, u, ts, ver, m.ct).run();
      if (!r.meta.changes) return;
      this.fanout({ t: 'msg', id: m.id, u, ts, ver, ct: m.ct });
      this.ctx.waitUntil(this.pushOffline(h, u, { t: 'msg', h, id: m.id, u, ver, ct: m.ct }));
    } else if (m.t === 'del') {
      if (!ID.test(m.id || '')) return;
      const r = await DB.prepare('DELETE FROM messages WHERE home_id = ? AND id = ? AND sender = ?').bind(h, m.id, u).run();
      if (r.meta.changes) this.fanout({ t: 'del', id: m.id });
    } else if (m.t === 'loc') {
      if (typeof m.ct !== 'string' || m.ct.length > 4000) return;
      const ver = Math.max(1, parseInt(m.ver, 10) || 1);
      await DB.prepare('INSERT OR REPLACE INTO live(home_id, user_id, ver, ct, updated_at) VALUES (?, ?, ?, ?, ?)').bind(h, u, ver, m.ct, t).run();
      this.fanout({ t: 'loc', u, ver, ct: m.ct, at: t }, ws);
    } else if (m.t === 'stop') {
      await DB.prepare('DELETE FROM live WHERE home_id = ? AND user_id = ?').bind(h, u).run();
      this.fanout({ t: 'loc', u, ct: null, at: t }, ws);
    }
  }
  async pushOffline(homeId, sender, payload) {
    const online = new Set(this.online());
    const rows = (await this.env.DB.prepare("SELECT user_id FROM members WHERE home_id = ? AND status = 'active' AND user_id != ?").bind(homeId, sender).all()).results;
    await Promise.all(rows.filter((r) => !online.has(r.user_id)).map((r) => pushToUser(this.env, r.user_id, payload, { ttl: 3600, urgency: 'normal' })));
  }
  async webSocketClose(ws) { try { ws.close(); } catch {} this.presence(); }
  async webSocketError() { this.presence(); }
}
