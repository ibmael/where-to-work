/* The visitor's account: who they are, their CV and what they applied to. The record itself is on the site. */
import { due } from '../../desk/application-record.js';
import * as api from './api.js';
import { clearPdf, keepPdf } from './files.js';
import { keep, settings } from './settings.js';
import { store } from './store.js';

/** `email` is null when nobody is signed in, and undefined while the accounts do not answer. `known` is true once we have looked. */
const box = store({ email: undefined, known: false, cv: null, today: '', applications: [] });
export const account = box.state;
export const useAccount = box.use;

const why = r => (r?.ok ? '' : (r?.json?.error ?? 'down'));
let file = null;
/** Everything of one person leaves with them. */
const out = async () => {
  file = null;
  clearPdf();
  keep({ pending: null });
  await api.forget();
  box.set({ email: null, known: true, cv: null, applications: [] });
};

export async function refresh() {
  if (!api.signedIn()) return box.set({ email: null, known: true, cv: null, applications: [] });
  const r = await api.ask('applications');
  if (r?.ok && r.json && !r.json.email) return out(); // the session ended after its 30 days
  if (!r?.ok || !r.json) return box.set({ known: true }); // what was read before stays on the screen
  const { email, cv, today, applications } = r.json;
  box.set({ email, known: true, cv, today, applications });
}
/** Called once, when the app opens. */
export const wake = async () => {
  await api.wake();
  await refresh();
};

export async function enter(fresh, email, password, cv) {
  const form = fresh && api.formOf({ email, password }, cv);
  const r = await (fresh
    ? api.ask('account', { method: 'POST', ...form, time: 60_000 })
    : api.ask('session', { method: 'POST', body: { email, password } }));
  if (!r?.ok) return why(r);
  file = null;
  await refresh();
  return '';
}
export const newPassword = async (current, password) =>
  why(await api.ask('password', { method: 'PUT', body: { current, password } }));
export async function putCv(cv) {
  const r = await api.ask('cv', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(cv.name) },
    body: cv.bytes,
    time: 60_000,
  });
  if (!r?.ok) return why(r);
  file = null;
  await refresh();
  return '';
}
/** The CV as a file on the phone, brought once and kept until it changes or its owner leaves. */
export async function cvFile() {
  if (file) return file;
  const { email, cv } = account,
    r = await api.ask('cv', { as: 'bytes', time: 40_000 });
  if (!r?.bytes || account.email !== email) return null;
  return (file = await keepPdf(cv ?? 'CV.pdf', r.bytes));
}
/** Leaving works without the network too: the phone forgets the session either way. */
export async function leave() {
  await api.ask('session', { method: 'DELETE', time: 6000 });
  await out();
}
export async function erase() {
  const r = await api.ask('account', { method: 'DELETE' });
  if (r?.ok) await out();
  return !!r?.ok;
}

/** The address a company published for applicants, null when it has none, and undefined when it could not be asked. */
const boxes = new Map();
export async function mailbox(slug) {
  if (boxes.has(slug)) return boxes.get(slug);
  const r = await api.ask(`mailbox?slug=${encodeURIComponent(slug)}`);
  if (!r?.ok) return undefined;
  boxes.set(slug, r.json.to);
  return r.json.to;
}

const changed = async (method, body) => {
  const r = await api.ask('applications', { method, body });
  if (r?.status === 401) await out();
  else if (r?.ok) await refresh();
  return !!r?.ok;
};
export const record = (company, source, { to, subject } = {}) =>
  changed('POST', { company: company.name, slug: company.slug, source, email: to, subject });
export const change = (id, { status, followedUp }) => changed('PATCH', { slug: id, status, followedUp });
export const drop = id => changed('DELETE', { slug: id });

export const applied = slug => account.applications.find(a => a.slug === slug);
/** Interviews to prepare for, companies to write to again, and a letter that nobody said was sent. */
export const urgent = () =>
  account.email
    ? account.applications.filter(a => ['Interview', 'Offer'].includes(a.status) || due(a, account.today)).length +
      (settings.pending && !settings.pending.again ? 1 : 0)
    : 0;
