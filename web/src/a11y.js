// Gives switches and fields that have no label a spoken name (for screen readers and voice control), taken from the text right beside them.
// It only fills in what is missing, so anything already labelled is left alone. Runs after each screen and sheet is drawn.
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80);

export function nameControls(root) {
  if (!root?.querySelectorAll) return;
  for (const b of root.querySelectorAll('button[role="switch"]:not([aria-label]):not([aria-labelledby])')) {
    const row = b.closest('.row2, .rowt, .row, li, .card, .fld') || b.parentElement;
    const title = row?.querySelector('.t2, .rt, .ttl') || row?.querySelector('.lbl, .cp');
    const txt = clean(title?.textContent) || clean(row?.textContent);
    if (txt) b.setAttribute('aria-label', txt);
  }
  for (const i of root.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([aria-label]):not([aria-labelledby]), textarea:not([aria-label]):not([aria-labelledby]), select:not([aria-label]):not([aria-labelledby])')) {
    if (i.labels && i.labels.length) continue;
    const txt = clean(i.closest('.fld')?.querySelector('.lbl')?.textContent) || clean(i.getAttribute('title')) || clean(i.getAttribute('placeholder'));
    if (txt) i.setAttribute('aria-label', txt);
  }
}
