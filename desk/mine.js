/* A visitor's own applications, kept in their account. The email of the account is the one they apply with. */
import { flip, news, together, told } from './saved.js';
import { forget } from './send.js';
import { store } from './store.js';
const OLD = 'wtw-mine';
const send = (path, options, time = 12000) =>
  fetch(`/api/${path}`, { ...options, signal: AbortSignal.timeout(time) }).catch(() => null);
const ask = (path, method = 'GET', body) =>
  send(path, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
const done = async sent => {
  const r = await sent;
  if (r?.status === 401) account.email = null;
  return !!r?.ok;
};

/** `email` is null when nobody is signed in, and undefined while the accounts do not answer. `cv` is the name of the visitor's file.
    `proving` is an address that was signed up with and not yet shown to be theirs: until then nobody is signed in. */
export const account = { email: undefined, cv: null, portfolio: '', proving: '' };

/** The companies that were marked. They are kept here too, for someone without an account and for when the network is away. */
const SAVED = 'wtw-pro-saved',
  WAITS = 'wtw-saved-waits';
const before = store(SAVED) ?? [];
let marks = { saved: before, waits: store(WAITS) ?? Object.fromEntries(before.map(s => [s, true])) };
export const saved = new Set(before);
const setMarks = next => {
  marks = next;
  saved.clear();
  for (const s of marks.saved) saved.add(s);
  store(SAVED, marks.saved);
  store(WAITS, marks.waits);
};
const tellMarks = async () => {
  const sent = marks.waits,
    body = account.email && news(sent);
  if (body && (await done(ask('saved', 'PATCH', body)))) setMarks({ ...marks, waits: told(marks.waits, sent) });
};
export const mark = slug => {
  setMarks(flip(marks, slug));
  tellMarks();
};

/** The same shape as the owner's record from the API, so that one dashboard shows both. */
export const read = async () => {
  const r = await ask('applications'),
    got = r?.ok ? await r.json().catch(() => null) : null;
  account.proving = got?.unproved ? got.email : '';
  account.email = got ? (got.unproved ? null : got.email) : undefined;
  account.cv = got?.cv ?? null;
  account.portfolio = got?.portfolio ?? '';
  if (!account.email) return null;
  setMarks({ ...marks, saved: together(got.saved ?? [], marks.waits) });
  tellMarks();
  return {
    today: got.today,
    applications: got.applications.map(a => ({
      email: '',
      person: '',
      subject: '',
      notes: '',
      reply: '',
      nextStep: '',
      ...a,
    })),
    positions: [],
    contacted: [],
  };
};
export const add = (company, slug, source, mail = {}) =>
  done(ask('applications', 'POST', { company, slug, source, email: mail.to, subject: mail.subject }));
/** `to` is the address a company published for applicants, or null; `sentOn` is the day of the first letter to it, or ''.
    Undefined when it could not be asked. */
export const mailbox = async slug => {
  const r = await ask(`mailbox?slug=${encodeURIComponent(slug)}`);
  return r?.ok ? r.json().catch(() => undefined) : undefined;
};
/** Asked just before a letter leaves, and it is remembered at once. Resolves to `{ first }`, to `{ sentOn }` when one went there before,
    or to null when it could not be asked. The answer has to come while the browser still lets Google's window open. */
export const claim = async (slug, again) => {
  const r = await send(
    'mailbox',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, again }) },
    4000,
  );
  return r?.ok || r?.status === 409 ? r.json().catch(() => null) : null;
};
/** The letter did not leave. */
export const unclaim = slug => ask('mailbox', 'DELETE', { slug });
export const drop = slug => done(ask('applications', 'DELETE', { slug }));
export const change = (slug, { status, followedUp, meetsAt }) =>
  done(ask('applications', 'PATCH', { slug, status, followedUp, meetsAt }));

/** Before there were accounts the list was kept in the browser. It moves into the first account that is opened here. */
const bringOld = async () => {
  let old = [];
  try {
    old = JSON.parse(localStorage.getItem(OLD)) ?? [];
  } catch {
    /* nothing to bring */
  }
  if (Array.isArray(old) && old.length && (await done(ask('applications', 'POST', { applications: old }))))
    localStorage.removeItem(OLD);
};
/** Resolves to '' when it worked, or to the reason it did not. */
const why = async r => (r?.ok ? '' : ((await r?.json().catch(() => null))?.error ?? 'down'));
export const enter = async (fresh, email, password, cv, portfolio = '') => {
  let r;
  file = null;
  if (fresh) {
    const form = new FormData();
    form.set('email', email);
    form.set('password', password);
    form.set('portfolio', portfolio);
    form.set('cv', cv, cv.name);
    r = await send('account', { method: 'POST', body: form }, 60000);
  } else r = await ask('session', 'POST', { email, password });
  if (!r?.ok) return why(r);
  const { unproved, sent } = await r.json().catch(() => ({}));
  account.proving = unproved ? email.toLowerCase() : '';
  // the code is on its way only when the server says so
  account.coded = sent;
  if (!unproved) await bringOld();
  return '';
};
/** Another code by email. */
export const askCode = async () => why(await ask('code', 'POST', {}));
/** The code, or Google's word for the address. */
export const prove = async body => {
  const no = await why(await ask('code', 'PUT', body));
  if (no) return no;
  account.proving = '';
  await bringOld();
  return '';
};
export const setPortfolio = async portfolio => {
  const r = await ask('account', 'PATCH', { portfolio });
  if (!r?.ok) return why(r);
  account.portfolio = (await r.json()).portfolio;
  return '';
};
/** A new password for someone who forgot it, with Google's word that the address is theirs. */
export const reset = async (token, email, password) => {
  file = null;
  forget();
  return why(await ask('password', 'POST', { token, email, password }));
};
export const newPassword = async (current, password) => why(await ask('password', 'PUT', { current, password }));
/** What is wrong with a file before it is sent, or ''. The server looks again. */
export const wrong = async f =>
  !f?.size ? 'no-cv' : f.size > 3 * 1024 * 1024 ? 'big-cv' : (await f.slice(0, 5).text()) !== '%PDF-' ? 'not-pdf' : '';
export const putCv = async f => {
  file = null;
  return (
    (await wrong(f)) ||
    why(
      await send(
        'cv',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(f.name) },
          body: f,
        },
        60000,
      ),
    )
  );
};
/** The visitor's CV, read once and kept while the page is open. */
let file = null;
export const cvFile = async () => {
  if (file) return file;
  const r = await send('cv', {}, 30000);
  return r?.ok ? (file = new File([await r.blob()], account.cv ?? 'CV.pdf', { type: 'application/pdf' })) : null;
};
/** What the account keeps does not stay in the browser for the next person. */
const out = async path => {
  file = null;
  forget();
  const gone = await done(ask(path, 'DELETE'));
  if (gone) setMarks({ saved: [], waits: {} });
  return gone;
};
export const leave = async () => {
  await tellMarks();
  return out('session');
};
export const erase = () => out('account');
