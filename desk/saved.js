/* The saved companies of an account. A change is kept in `waits` until the account has it, so nothing is lost without the network
   and the account is never written over by an older list. The phone app shares this. */

/** `waits` holds what was changed here and not told yet: a slug, and whether it is saved. */
export const flip = ({ saved, waits }, slug) => {
  const on = !saved.includes(slug);
  return { saved: on ? [slug, ...saved] : saved.filter(s => s !== slug), waits: { ...waits, [slug]: on } };
};
/** What the account needs to be told, or null when it knows everything. */
export const news = waits => {
  const add = Object.keys(waits).filter(s => waits[s]),
    remove = Object.keys(waits).filter(s => !waits[s]);
  return add.length || remove.length ? { add, remove } : null;
};
/** Takes away what was told, and leaves what was changed again in the meantime. */
export const told = (waits, sent) => Object.fromEntries(Object.entries(waits).filter(([s, on]) => sent[s] !== on));
/** The list of the account, with what it does not know yet on top. */
export const together = (list, waits) => [
  ...Object.keys(waits).filter(s => waits[s] && !list.includes(s)),
  ...list.filter(s => waits[s] !== false),
];
