/* The letter to one company: written from the visitor's own CV, opened in their mail app with the CV attached, and recorded
   when they say it was sent. The app cannot send by itself, and does not ask for a way into their mail. */
import { composeAsync, getClients } from 'expo-mail-composer';
import { letter } from '../../desk/cv-letter.js';
import { account, cvFile, mailbox, record } from './account.js';
import { factsOfPdf, forgetLines } from './reader.js';
import { cheer, setPending } from './screen.js';

/** What the visitor changed in a letter stays while the app is open. */
const drafts = new Map();
let holder = null;
const mineOnly = () => {
  if (holder === account.email) return;
  holder = account.email;
  drafts.clear();
  forgetLines();
};
const key = (company, lang) => `${company.slug} ${lang} ${account.cv}`;

/** Resolves to the facts of the CV and the company's address, or to `{ why: 'cv' }` when the file did not come. */
export async function prepare(company) {
  mineOnly();
  const [file, to] = await Promise.all([cvFile(), mailbox(company.slug)]);
  if (!file) return { why: 'cv' };
  const facts = await factsOfPdf(file.uri);
  return { facts, to, file, lang: facts.arabic ? 'ar' : 'en' };
}
export const draftOf = (facts, company, lang) =>
  drafts.get(key(company, lang)) ?? letter(facts, lang === 'ar' ? company.ar : company.en, lang, account.email);
export const keepDraft = (company, lang, draft) => drafts.set(key(company, lang), draft);

/** Opens the mail app with everything in place. Resolves to '' or to the reason it did not open. */
export async function openMail(company, { to, file, subject, body }) {
  if (!getClients().length) return 'no-mail';
  setPending({ slug: company.slug, name: company.name, to, subject });
  try {
    await composeAsync({ recipients: [to], subject, body, attachments: [file.uri] });
    return '';
  } catch {
    setPending(null);
    return 'mail';
  }
}
/** The visitor says that it left. */
export async function sent(company, pending) {
  if (!(await record(company, 'Email', pending))) return false;
  setPending(null);
  cheer(company.slug);
  return true;
}
export const notSent = () => setPending(null);
