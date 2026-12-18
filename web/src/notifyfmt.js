// Turns a reminder or message wake-up into the words, buttons and picture of a notification.
// Used by the service worker (web) and by native.js (iPhone and Android apps), so both say the same thing.
export function inferCategory(p, d) {
  const tpl = (d?.tpl || p.c || '').toLowerCase();
  if (tpl && tpl !== 'own') return tpl;
  const id = String(p.id || '');
  if (id === 'crem_outing_nudge') return 'outing';
  if (id.startsWith('crem_care_md_') || id.startsWith('crem_care_mr_')) return 'medicine';
  if (id.startsWith('crem_care_fn_')) return 'finance';
  if (id.startsWith('crem_care_bl_')) return 'bill';
  if (id.startsWith('crem_care_td_')) return 'todo';
  if (id.startsWith('crem_care_fd_') || id.startsWith('exp_')) return 'food';
  if (id.startsWith('crem_care_oc_')) return 'occasion';
  if (id.startsWith('crem_care_up_')) return 'upkeep';
  if (id.startsWith('crem_care_ve_')) return 'vault';
  if (id.startsWith('crem_care_ms_')) return 'misc';
  if (id.startsWith('crem_care_pc_')) return 'pet';
  if (id.startsWith('crem_care_bm_') || id.startsWith('crem_care_bv_')) return 'baby';
  if (id.startsWith('crem_sos_')) return 'emergency';
  if (id.startsWith('crem_jrn_')) return 'journey';
  if (id === 'crem_daily_plan_11pm') return 'plan_day';
  if (p.k === 'memory') return 'memory';
  return 'own';
}

export function targetRoute(p, d) {
  if (p.t === 'msg') return '/#/chat';
  const cat = inferCategory(p, d);
  if (cat === 'outing' || cat === 'buy') return '/#/errands';
  if (cat === 'medicine') return '/#/meds';
  if (cat === 'finance') return '/#/finances';
  if (cat === 'bill' || cat === 'todo' || cat === 'occasion') return '/#/bills';
  if (cat === 'food') return '/#/food';
  if (cat === 'upkeep') return '/#/upkeep';
  if (cat === 'vault') return '/#/vault';
  if (cat === 'misc') return '/#/misc';
  if (cat === 'pet') return '/#/pets';
  if (cat === 'baby') return '/#/baby';
  if (cat === 'emergency') return '/#/emergency';
  if (cat === 'place' || cat === 'safe') return '/#/family';
  if (cat === 'journey') return d?.journeyId ? '/#/journey/' + d.journeyId : '/#/family';
  if (cat === 'plan_day') return '/#/home?plan=1';
  if (p.t === 'due' && p.k === 'memory') return '/#/mem/' + p.id;
  if (p.k === 'care') return '/#/care';
  if (p.t === 'due' || p.t === 'rem_set') return '/#/home?notif=' + encodeURIComponent(p.id || '1');
  return '/#/home';
}

export function actionsFor(p, d) {
  if (p.t === 'msg') return [{ action: 'open_chat', title: 'Reply' }];
  if (p.t !== 'due') return [];
  const cat = inferCategory(p, d);
  if (cat === 'emergency') {
    const acts = [];
    if (d?.lat != null && d?.lng != null) acts.push({ action: 'directions', title: 'Open Maps' });
    acts.push({ action: 'open_sos', title: 'Respond Now' });
    return acts;
  }
  if (cat === 'place' || cat === 'safe') return [{ action: 'done', title: 'Got it' }];
  if (cat === 'journey' || d?.infoOnly) return [];
  if (p.checkin) {
    const primary = (cat === 'medicine' || d?.medId) ? { action: 'med_taken', title: 'Taken' } : (cat === 'finance' || cat === 'bill' || d?.finId || d?.billId) ? { action: 'bill_paid', title: 'Paid' } : { action: 'done', title: 'Done' };
    return [primary, { action: 'open_checkin', title: 'What happened?' }];
  }
  if (cat === 'medicine' || d?.medId) {
    return [{ action: 'med_taken', title: 'Taken' }, { action: 'snooze_10', title: 'Snooze 10m' }];
  }
  if (cat === 'finance' || d?.finId || cat === 'bill' || d?.billId) {
    return [{ action: 'bill_paid', title: 'Mark paid' }, { action: 'snooze_60', title: 'Snooze 1h' }];
  }
  if (cat === 'outing' || cat === 'buy') {
    return [{ action: 'bought', title: 'Bought' }, { action: 'snooze_15', title: 'Snooze 15m' }];
  }
  if (cat === 'eat') {
    return [{ action: 'done', title: 'Done' }, { action: 'snooze_30', title: 'Snooze 30m' }];
  }
  return [{ action: 'done', title: 'Done' }, { action: 'snooze_10', title: 'Snooze 10m' }];
}

export function bannerForCat(cat) {
  if (cat === 'medicine') return '/notif/med.png';
  if (cat === 'finance' || cat === 'bill') return '/notif/bill.png';
  if (cat === 'outing' || cat === 'buy') return '/notif/errand.png';
  if (cat === 'food' || cat === 'grocery') return '/notif/grocery.png';
  if (cat === 'pet') return '/notif/pet.png';
  if (cat === 'baby') return '/notif/baby.png';
  if (cat === 'emergency') return '/notif/sos.png';
  return '/notif/misc.png';
}

export function formatReminder(cat, d, p, sender, names = {}) {
  let text = String(d?.text || d?.title || '').trim();
  let who = d?.forWho || '';
  const mBracket = text.match(/^\[([^\]]+)\]\s*(.+)$/);
  if (mBracket) {
    if (!who) who = mBracket[1];
    text = mBracket[2];
  }
  const asgName = d?.assignedTo && names[d.assignedTo] ? names[d.assignedTo].split(' ')[0] : '';
  const titleByCat = {
    medicine: who ? `Medicine · ${who}` : 'Medicine reminder',
    finance: 'Finance / EMI due',
    bill: 'Bill payment due',
    todo: 'To-do reminder',
    food: 'Food expiring soon',
    outing: 'Heading out list',
    buy: 'Shopping reminder',
    eat: 'Food spot reminder',
    upkeep: 'Home upkeep due',
    vault: 'Document expiring',
    occasion: 'Upcoming occasion',
    misc: 'Quick reminder',
    pet: 'Pet care reminder',
    baby: 'Maternity & baby care',
    emergency: 'EMERGENCY SOS',
    place: 'Family update',
    safe: 'Family update',
    journey: 'Family Journey update',
    plan_day: 'Plan tomorrow',
    water: 'Water reminder',
    call: sender ? `Call ${sender}` : 'Call reminder',
  };
  const fallbackBodyByCat = {
    medicine: 'Check Medicines & Health to mark dose taken.',
    finance: 'Check Finances & EMIs to view or mark paid.',
    bill: 'Check Bills & Reminders to view or mark paid.',
    todo: 'Check your To-do list to mark done.',
    food: 'Check Food expiry to see what expires next.',
    outing: 'Check your Heading out list for remaining items.',
    buy: 'Check your shopping items.',
    upkeep: 'Check Home upkeep for scheduled service.',
    vault: 'Check Document vault for expiring document.',
    occasion: 'Check Bills & Occasions for details.',
    misc: 'Open Quick reminders to view or mark done.',
    pet: 'Open Pet care to mark completed.',
    baby: 'Open Maternity & baby care to view details.',
    emergency: 'Tap immediately to open live map, chat & ER details.',
    journey: 'Open Loci to view the live journey timeline.',
    plan_day: 'Tap to add tomorrow’s tasks, errands & reminders.',
  };
  let title = titleByCat[cat] || (sender && p.o !== p._me ? `Reminder from ${sender}` : 'Loci · Live');
  const baseBody = text || fallbackBodyByCat[cat] || (sender ? `From ${sender} — tap to view.` : 'Tap to view details.');
  let body = asgName && !baseBody.includes(asgName) ? `${baseBody} · Assigned to ${asgName} (Family backup)` : baseBody;
  if (p.checkin && cat !== 'emergency') {
    title = `What happened? · ${title}`;
    body = `Still undone: ${baseBody}. Tap to delay 1–2d, pass to family, drop, or mark done.`;
  } else if (p.delegated && sender) {
    title = `${sender} passed this to you`;
  }
  return { title, body, image: bannerForCat(cat) };
}

