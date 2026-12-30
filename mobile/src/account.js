/* The visitor's account: who they are, their CV and what they applied to. The record itself is on the site. */
import { due, live, riyadh } from '../../desk/application-record.js';
import { news, together, told } from '../../desk/saved.js';
import * as api from './api.js';
import { clearPdf, keepPdf } from './files.js';
import { keep, keepLast, readLast, settings } from './settings.js';
import { store } from './store.js';

/** `proving` is an address that was signed up with and not yet shown to be theirs: until then `email` stays null.
    `email` is null when nobody is signed in, and undefined while the accounts do not answer. `known` is true once we have looked,
    and `away` while what is shown was read earlier. */
const box = store({
  email: undefined,
  known: false,
  cv: null,
  today: '',
  applications: [],
  away: false,
  portfolio: '',
  proving: '',
});
export const account = box.state;
export const useAccount = box.use;

const NOBODY = { email: null, known: true, cv: null, applications: [], portfolio: '', proving: '' };
const why = r => (r?.ok ? '' : (r?.json?.error ?? 'down'));
let file = null;
/** Everything of one person leaves with them. When the session only ended, a bookmark that the account does not know yet waits. */
const out = async ended => {
  file = null;
  clearPdf();
  const waits = ended ? Object.fromEntries(Object.entries(settings.waits).filter(([, on]) => on)) : {};
  keep({ pending: [], saved: Object.keys(waits), waits });
  keepLast(null);
  await api.forget();
  box.set(NOBODY);
};

/** Tells the account which companies were marked here. Without the network they wait for the next time. */
export async function tellSaved() {
  const sent = settings.waits,
    body = api.signedIn() && news(sent);
  if (!body) return;
  const r = await api.ask('saved', { method: 'PATCH', body, time: 8000 });
  if (r?.ok) keep({ waits: told(settings.waits, sent) });
}

export async function refresh() {
  if (!api.signedIn()) return box.set(NOBODY);
  const r = await api.ask('applications');
  if (r?.ok && r.json && !r.json.email) return out(true); // the session ended after its 30 days
  if (r?.ok && r.json?.unproved) return box.set({ ...NOBODY, proving: r.json.email });
  // what was read before stays on the screen, and the days go on
  if (!r?.ok || !r.json) return box.set({ known: true, away: true, today: riyadh.day(Date.now()) });
  const { email, cv, today, applications, saved = [], portfolio = '' } = r.json;
  keep({ saved: together(saved, settings.waits) });
  keepLast({ email, cv, applications, portfolio });
  box.set({ email, known: true, cv, today, applications, portfolio, proving: '', away: false });
  tellSaved();
}
/** Called once, when the app opens. */
export const wake = async () => {
  const last = (await api.wake()) && (await readLast());
  if (last?.email) box.set({ ...last, today: riyadh.day(Date.now()), known: true });
  await refresh();
};

/** When another code may be asked for, and whether the first one left: null when it is not known. */
export const code = { next: 0, sent: null };
const codeLeft = sent => {
  code.sent = sent;
  if (sent) code.next = Date.now() + 60_000;
};
export async function enter(fresh, email, password, cv, portfolio = '') {
  const form = fresh && api.formOf({ email, password, portfolio }, cv);
  const r = await (fresh
    ? api.ask('account', { method: 'POST', ...form, time: 60_000 })
    : api.ask('session', { method: 'POST', body: { email, password } }));
  if (!r?.ok) return why(r);
  file = null;
  codeLeft(r.json?.sent ?? null);
  // the answer already says that a code is needed, whether or not the next one arrives
  if (r.json?.unproved) box.set({ ...NOBODY, proving: r.json.email });
  else await refresh();
  return '';
}
/** Another code by email. */
export async function askCode() {
  const no = why(await api.ask('code', { method: 'POST', body: {} }));
  if (!no) codeLeft(true);
  return no;
}
export async function prove(digits) {
  const no = why(await api.ask('code', { method: 'PUT', body: { code: digits } }));
  if (!no) await refresh();
  return no;
}
export async function setPortfolio(portfolio) {
  const r = await api.ask('account', { method: 'PATCH', body: { portfolio } });
  if (!r?.ok) return why(r);
  box.set({ portfolio: r.json.portfolio });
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
  await tellSaved();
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
  if (r?.status === 401) await out(true);
  else if (r?.ok) await refresh();
  return !!r?.ok;
};
export const record = (company, source, { to, subject } = {}) =>
  changed('POST', { company: company.name, slug: company.slug, source, email: to, subject });
export const change = (id, { status, followedUp, meetsAt }) =>
  changed('PATCH', { slug: id, status, followedUp, meetsAt });
export const drop = id => changed('DELETE', { slug: id });

export const applied = slug => account.applications.find(a => a.slug === slug);
/** How many companies were applied to. */
export const total = () => account.applications.filter(live).length;
/** Interviews to prepare for, companies to write to again, and letters that nobody said were sent. */
/** First letters that nobody said were sent, without those that were recorded some other way since. */
export const unsaid = () => settings.pending.filter(p => !p.again && !applied(p.slug));
export const urgent = () =>
  account.email
    ? account.applications.filter(a => ['Interview', 'Offer'].includes(a.status) || due(a, account.today)).length +
      unsaid().length
    : 0;
