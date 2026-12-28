/* A visitor's own applications, kept in their account. The email of the account is the one they apply with. */
import { forget } from './send.js';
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

/** `email` is null when nobody is signed in, and undefined while the accounts do not answer. `cv` is the name of the visitor's file. */
export const account = { email: undefined, cv: null };

/** The same shape as the owner's record from the API, so that one dashboard shows both. */
export const read = async () => {
  const r = await ask('applications'),
    got = r?.ok ? await r.json().catch(() => null) : null;
  account.email = got ? got.email : undefined;
  account.cv = got?.cv ?? null;
  if (!got?.email) return null;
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
/** The address a company published for applicants, null when it has none, and undefined when it could not be asked. */
export const mailbox = async slug => {
  const r = await ask(`mailbox?slug=${encodeURIComponent(slug)}`);
  return r?.ok ? (await r.json()).to : undefined;
};
export const drop = slug => done(ask('applications', 'DELETE', { slug }));
export const change = (slug, { status, followedUp }) =>
  done(ask('applications', 'PATCH', { slug, status, followedUp }));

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
export const enter = async (fresh, email, password, cv) => {
  let r;
  file = null;
  if (fresh) {
    const form = new FormData();
    form.set('email', email);
    form.set('password', password);
    form.set('cv', cv, cv.name);
    r = await send('account', { method: 'POST', body: form }, 60000);
  } else r = await ask('session', 'POST', { email, password });
  const no = await why(r);
  if (!no) await bringOld();
  return no;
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
export const leave = () => {
  file = null;
  forget();
  return done(ask('session', 'DELETE'));
};
export const erase = () => {
  file = null;
  forget();
  return done(ask('account', 'DELETE'));
};
