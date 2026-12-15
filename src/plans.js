// What each plan allows. The limits count what people ENTER (people, rooms, things, memories, homes),
// never storage. Going back to Free never deletes anything: it only stops new additions past the limit.
export const PLANS = {
  free: { people: 4, rooms: 5, things: 25, memories: 15, homes: 1, customRooms: false, historyDays: 2 },
  plus: { people: 10, rooms: 1e9, things: 1e9, memories: 1e9, homes: 1, customRooms: true, historyDays: 30 },
};
export const LIMIT_KEYS = { room: 'rooms', thing: 'things', memory: 'memories' };
export const effectivePlan = (home, t = Date.now()) => (home.plan === 'plus' && home.plan_until && home.plan_until > t ? 'plus' : 'free');
export const limitsFor = (home, t) => { const p = PLANS[effectivePlan(home, t)]; return { ...p, rooms: p.rooms > 1e8 ? null : p.rooms, things: p.things > 1e8 ? null : p.things, memories: p.memories > 1e8 ? null : p.memories }; };

export async function usage(env, homeId) {
  const rows = await env.DB.prepare("SELECT kind, COUNT(*) n FROM records WHERE home_id = ? AND deleted = 0 AND kind IN ('room','thing','memory') GROUP BY kind").bind(homeId).all();
  const u = { rooms: 0, things: 0, memories: 0, people: 0 };
  for (const r of rows.results) u[LIMIT_KEYS[r.kind]] = r.n;
  u.people = (await env.DB.prepare("SELECT COUNT(*) n FROM members WHERE home_id = ? AND status = 'active'").bind(homeId).first()).n;
  return u;
}
export function planError(what, need = 'plus') {
  const e = new Error(what); e.plan = { need, what }; return e;
}
