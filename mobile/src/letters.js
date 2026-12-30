/* The letter to one company: written from the visitor's own CV, opened in their mail app with the CV attached, and recorded
   when they say it was sent. The app cannot send by itself, and does not ask for a way into their mail. */
import { composeAsync, getClients } from 'expo-mail-composer';
import { letter, reminder, writtenIn } from '../../desk/cv-letter.js';
import { account, change, cvFile, mailbox, record } from './account.js';
import { factsOfPdf, forgetLines } from './reader.js';
import { settings } from './settings.js';
import { cheer, unwait, wait } from './screen.js';

/** What the visitor changed in a letter stays while the app is open. */
const drafts = new Map();
let holder = null;
const mineOnly = () => {
  if (holder === account.email) return;
  holder = account.email;
  drafts.clear();
  forgetLines();
};
const key = (company, lang) => `${company.slug} ${lang} ${account.cv} ${account.portfolio}`;

/** Resolves to the facts of the CV and the company's address, or to `{ why: 'cv' }` when the file did not come. */
export async function prepare(company) {
  mineOnly();
  const [file, box] = await Promise.all([cvFile(), mailbox(company.slug)]);
  if (!file) return { why: 'cv' };
  const facts = await factsOfPdf(file.uri);
  return { facts, to: box?.to, sentOn: box?.sentOn, file, lang: facts.arabic ? 'ar' : 'en' };
}
export const draftOf = (facts, company, lang) =>
  drafts.get(key(company, lang)) ??
  letter(facts, lang === 'ar' ? company.ar : company.en, lang, account.email, account.portfolio);
export const keepDraft = (company, lang, draft) => drafts.set(key(company, lang), draft);

/** The day of the first letter to this company's address, '' when there was none, and null when it could not be asked. */
export const before = async company => (await mailbox(company.slug))?.sentOn ?? null;

/** Opens the mail app with everything in place. Resolves to '' or to the reason it did not open. */
export async function openMail(company, { to, file, subject, body }, more) {
  if (!getClients().length) return 'no-mail';
  const pending = { slug: company.slug, name: company.name, to, subject, ...more };
  wait(pending);
  try {
    await composeAsync({ recipients: [to], subject, body, attachments: [file.uri] });
    return '';
  } catch {
    unwait(pending);
    return 'mail';
  }
}
/** The visitor says that it left. */
export async function sent(company, pending) {
  if (!(await record(company, 'Email', pending))) return false;
  unwait(pending);
  cheer(company.slug);
  return true;
}
export const notSent = unwait;
/** The first letter to this company, or the reminder of this application, that was opened and not answered for. */
export const waitingFor = slug => settings.pending.find(p => p.slug === slug && !p.again);
export const waitingAgain = id => settings.pending.find(p => p.again === id);

/** The second letter, to a company that has been silent for a week. `why` is 'cv' or 'to' when a part of it did not come. */
export async function prepareAgain(a) {
  mineOnly();
  const [file, to] = await Promise.all([cvFile(), a.email || (a.slug ? mailbox(a.slug).then(box => box?.to) : null)]);
  if (to === null) return { why: 'none' };
  if (!file || !to) return { why: file ? 'to' : 'cv' };
  return {
    to,
    file,
    ...reminder(await factsOfPdf(file.uri), a, writtenIn(a.subject), account.email, account.portfolio),
  };
}
export const openAgain = (a, mail) => openMail({ slug: a.slug, name: a.company }, mail, { again: a.id });
/** It left: the next reminder is a week from now. */
export async function sentAgain(a) {
  if (!(await change(a.id, { followedUp: true }))) return false;
  unwait(waitingAgain(a.id));
  return true;
}
