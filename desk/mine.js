/* A visitor's own applications, kept in their account. The email of the account is the one they apply with. */
const OLD = 'wtw-mine';
const ask = (path, method = 'GET', body) => fetch(`/api/${path}`, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) }).catch(() => null);
const done = async sent => { const r = await sent; if (r?.status === 401) account.email = null; return !!r?.ok; };

/** `email` is null when nobody is signed in, and undefined while the accounts do not answer. */
export const account = { email: undefined };

/** The same shape as the owner's record from the API, so that one dashboard shows both. */
export const read = async () => { const r = await ask('applications'), got = r?.ok ? await r.json().catch(() => null) : null; account.email = got ? got.email : undefined; if (!got?.email) return null;
  return { today: got.today, applications: got.applications.map(a => ({ email: '', person: '', subject: '', notes: '', reply: '', nextStep: '', ...a })), positions: [], contacted: [] }; };
export const add = (company, slug, source) => done(ask('applications', 'POST', { company, slug, source }));
export const drop = slug => done(ask('applications', 'DELETE', { slug }));
export const change = (slug, { status, followedUp }) => done(ask('applications', 'PATCH', { slug, status, followedUp }));

/** Before there were accounts the list was kept in the browser. It moves into the first account that is opened here. */
const bringOld = async () => { let old = []; try { old = JSON.parse(localStorage.getItem(OLD)) ?? []; } catch { /* nothing to bring */ } if (Array.isArray(old) && old.length && await done(ask('applications', 'POST', { applications: old }))) localStorage.removeItem(OLD); };
/** Resolves to '' when it worked, or to the reason it did not. */
export const enter = async (fresh, email, password) => { const r = await ask(fresh ? 'account' : 'session', 'POST', { email, password }); if (!r?.ok) return (await r?.json().catch(() => null))?.error ?? 'down'; await bringOld(); return ''; };
export const leave = () => done(ask('session', 'DELETE'));
export const erase = () => done(ask('account', 'DELETE'));
