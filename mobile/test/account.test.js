/* The account of the app against the real server code, on a database that lives in memory. Nothing here leaves this computer. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { before, beforeEach, test } from 'node:test';
import { PGlite } from '../../accounts/node_modules/@electric-sql/pglite/dist/index.js';
import { handlers } from '../../accounts/handlers.js';

const p = (globalThis.phone = {
  secret: new Map(),
  kept: new Map(),
  files: new Map(),
  mails: [],
  clients: 1,
  online: true,
  codes: false,
  sends: true,
});
const NOTHING = 'export const Location = {}, LocationProfile = {}, LocationProvider = {};';
const FAKES = {
  'expo/fetch': 'export const fetch = (...a) => globalThis.phone.fetch(...a);',
  'expo-secure-store': `const { secret } = globalThis.phone;
    export const getItemAsync = async k => secret.get(k) ?? null, setItemAsync = async (k, v) => void secret.set(k, v), deleteItemAsync = async k => void secret.delete(k);`,
  '@react-native-async-storage/async-storage': `const { kept } = globalThis.phone;
    export default { getItem: async k => kept.get(k) ?? null, setItem: async (k, v) => void kept.set(k, v), removeItem: async k => void kept.delete(k) };`,
  'expo-document-picker': 'export const getDocumentAsync = async () => globalThis.phone.choice;',
  'expo-file-system': `const { files } = globalThis.phone;
    export const Paths = { cache: 'cache' };
    export class Directory { constructor(...a) { this.uri = a.map(x => x.uri ?? x).join('/'); }
      get exists() { return [...files.keys()].some(k => k.startsWith(this.uri)); }
      create() {} delete() { for (const k of [...files.keys()]) if (k.startsWith(this.uri)) files.delete(k); } }
    export class File extends Directory { get size() { return files.get(this.uri)?.length ?? 0; }
      async bytes() { return files.get(this.uri); } async write(b) { files.set(this.uri, b); } }`,
  'expo-mail-composer': `const p = globalThis.phone;
    export const getClients = () => Array(p.clients).fill({}), composeAsync = async m => void p.mails.push(m);`,
  './reader.js': 'export const factsOfPdf = async () => ({}), forgetLines = () => {};',
  'expo-location/next': NOTHING,
  'expo-speech': 'export const speak = 0, stop = 0, getAvailableVoicesAsync = 0;',
  'react-native': 'export const Vibration = {}, Platform = {}, PermissionsAndroid = { PERMISSIONS: {} };',
};
registerHooks({
  resolve: (name, context, next) =>
    FAKES[name]
      ? { url: `fake:${name}`, shortCircuit: true }
      : next(/^\.\/[\w-]+$/.test(name) ? `${name}.js` : name, context),
  load: (url, context, next) =>
    url.startsWith('fake:')
      ? { format: 'module', source: FAKES[url.slice(5)], shortCircuit: true }
      : url.endsWith('.json') && !url.includes('node_modules')
        ? { format: 'module', source: `export default ${readFileSync(new URL(url), 'utf8')}`, shortCircuit: true }
        : next(url, context),
});

const PDF = new TextEncoder().encode('%PDF-1.7 a small test file'),
  NAME = 'السيرة الذاتية.pdf',
  CV = { name: NAME, bytes: PDF },
  EMDHA = { slug: 'emdha', name: 'Emdha' };
let app, letters, screen, files, settings, SITE, db;
before(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../../accounts/schema.sql', import.meta.url), 'utf8'));
  const query = async (text, values) => (await db.query(text, values)).rows,
    boxes = { emdha: 'jobs@emdha.test', elm: 'jobs@elm.test' },
    open = handlers(query, boxes),
    coded = handlers(query, boxes, undefined, {
      codes: { send: async () => p.sends, check: async (email, code) => code === '123456' },
    });
  p.fetch = async (url, { credentials, ...o }) => {
    if (!p.online) throw new Error('offline');
    assert.equal(credentials, 'omit');
    const { host, pathname } = new URL(url),
      run = (p.codes ? coded : open)[pathname.replace('/api/', '')][o.method];
    return run(new Request(url, { method: o.method, body: o.body, headers: { ...o.headers, host } }));
  };
  app = await import('../src/account.js');
  letters = await import('../src/letters.js');
  screen = await import('../src/screen.js');
  files = await import('../src/files.js');
  ({ settings } = await import('../src/settings.js'));
  ({ SITE } = await import('../src/site.js'));
});
let people = 0;
const join = async () => {
  const email = `person${++people}@example.com`;
  assert.equal(await app.enter(true, email, 'secret1', CV), '');
  return email;
};
beforeEach(async () => {
  p.online = true;
  p.clients = 1;
  p.codes = false;
  p.sends = true;
  p.mails.length = 0;
  if (!app) return;
  await app.leave();
  await db.query('delete from attempts'); // the server lets one place make ten accounts in a quarter of an hour
});

test('talks to the live site, and to nothing else', () => assert.equal(SITE, 'https://wheretowork-riyadh.vercel.app'));

test('signs up with an Arabic file name, and is still signed in after the app was closed', async () => {
  const email = await join();
  assert.equal(app.account.email, email);
  assert.equal(app.account.cv, NAME);
  assert.equal(p.secret.size, 1);
  assert.ok(
    ![...p.kept.values()].join().includes([...p.secret.values()][0]),
    'the session is only in the encrypted store',
  );
  await app.wake();
  assert.equal(app.account.email, email);
});

test('says why an account was refused', async () => {
  const email = await join();
  await app.leave();
  assert.equal(await app.enter(true, email, 'secret1', CV), 'taken');
  assert.equal(await app.enter(false, email, 'not this', null), 'wrong');
  assert.equal(app.account.email, null);
  p.online = false;
  assert.equal(await app.enter(false, email, 'secret1', null), 'down');
});

test('changes the password and the CV', async () => {
  const email = await join();
  assert.equal(await app.newPassword('wrong one', 'secret2'), 'wrong-current');
  assert.equal(await app.newPassword('secret1', 'secret2'), '');
  assert.equal(await app.putCv({ name: 'New.pdf', bytes: new TextEncoder().encode('%PDF-1.7 another') }), '');
  assert.equal(app.account.cv, 'New.pdf');
  assert.match(new TextDecoder().decode((await app.cvFile()).bytes), /another/);
  await app.leave();
  assert.equal(await app.enter(false, email, 'secret2', null), '');
});

test('leaves nothing of one person for the next, even without a network', async () => {
  await join();
  const file = await app.cvFile();
  assert.deepEqual(file.bytes, PDF);
  screen.wait({ slug: 'emdha', name: 'Emdha' });
  p.online = false;
  await app.leave();
  assert.equal(app.account.email, null);
  assert.equal(p.secret.size, 0);
  assert.equal(p.files.size, 0);
  assert.deepEqual(settings.pending, []);
});

test('deletes the account and everything in it', async () => {
  const email = await join();
  assert.equal(await app.erase(), true);
  assert.equal(app.account.email, null);
  assert.equal((await db.query('select 1 from users where email = $1', [email])).rows.length, 0);
});

test('opens the letter in the mail app with the CV, and records it only when the visitor says it was sent', async () => {
  await join();
  const { to, file } = await letters.prepare(EMDHA);
  assert.equal(to, 'jobs@emdha.test');
  assert.equal(await letters.openMail(EMDHA, { to, file, subject: 'A job', body: 'Hello' }), '');
  assert.deepEqual(p.mails, [{ recipients: [to], subject: 'A job', body: 'Hello', attachments: [file.uri] }]);
  assert.equal(app.applied('emdha'), undefined);
  assert.equal(app.urgent(), 1);
  assert.equal(await letters.sent(EMDHA, letters.waitingFor('emdha')), true);
  assert.equal(app.applied('emdha').subject, 'A job');
  assert.equal(app.applied('emdha').email, to);
  assert.deepEqual(settings.pending, []);
  assert.equal(screen.screen.sent, 'emdha');
});

test('does not lose the question when the record could not be saved', async () => {
  await join();
  const { to, file } = await letters.prepare(EMDHA);
  await letters.openMail(EMDHA, { to, file, subject: 'A job', body: 'Hello' });
  p.online = false;
  assert.equal(await letters.sent(EMDHA, letters.waitingFor('emdha')), false);
  assert.equal(settings.pending[0].slug, 'emdha');
});

test('says so when the phone has no mail app', async () => {
  await join();
  p.clients = 0;
  assert.equal(
    await letters.openMail(EMDHA, { to: 'a@b.test', file: { uri: 'x' }, subject: 's', body: 'b' }),
    'no-mail',
  );
  assert.deepEqual(settings.pending, []);
});

test('changes, counts and deletes an application', async () => {
  await join();
  assert.equal(await app.record(EMDHA, 'Company site'), true);
  assert.equal(app.urgent(), 0);
  assert.equal(await app.change('emdha', { status: 'Interview' }), true);
  assert.equal(app.applied('emdha').status, 'Interview');
  assert.equal(app.urgent(), 1);
  p.online = false;
  await app.refresh();
  assert.equal(app.account.applications.length, 1, 'what was read stays when the network goes');
  p.online = true;
  assert.equal(await app.drop('emdha'), true);
  assert.equal(app.applied('emdha'), undefined);
});

test('goes back to signing in when the session has ended', async () => {
  await join();
  await db.query('delete from sessions');
  assert.equal(await app.record(EMDHA, 'Email'), false);
  assert.equal(app.account.email, null);
});

test('refuses a file that is not a PDF, is empty or is too large', async () => {
  const choose = async bytes => {
    p.files.set('x.pdf', bytes);
    p.choice = { canceled: false, assets: [{ name: 'x.pdf', uri: 'x.pdf' }] };
    return files.choosePdf();
  };
  assert.equal((await choose(new Uint8Array())).why, 'no-cv');
  assert.equal((await choose(new TextEncoder().encode('hello there'))).why, 'not-pdf');
  assert.equal((await choose(new Uint8Array(3 * 1024 * 1024 + 1))).why, 'big-cv');
  assert.equal((await choose(PDF)).size, PDF.length);
  p.choice = { canceled: true };
  assert.equal(await files.choosePdf(), null);
  p.files.clear();
});

test('writes a reminder a week later, and counts the week again only when it was sent', async () => {
  await join();
  await app.record(EMDHA, 'Email', { to: 'jobs@emdha.test', subject: 'طلب توظيف' });
  await db.query(
    "update applications set sent_on = current_date - 9, follow_up_on = current_date - 2 where slug = 'emdha'",
  );
  await app.refresh();
  assert.equal(app.urgent(), 1);
  const mail = await letters.prepareAgain(app.applied('emdha'));
  assert.equal(mail.to, 'jobs@emdha.test');
  assert.equal(mail.subject, 'Re: طلب توظيف');
  assert.match(mail.body, /السادة فريق Emdha/);
  assert.equal(await letters.openAgain(app.applied('emdha'), mail), '');
  assert.deepEqual(p.mails[0].attachments, [mail.file.uri]);
  assert.equal(app.urgent(), 1, 'the same company is not counted twice');
  p.online = false;
  assert.equal(await letters.sentAgain(app.applied('emdha')), false);
  assert.equal(settings.pending[0].again, 'emdha', 'the question stays when it could not be saved');
  p.online = true;
  assert.equal(await letters.sentAgain(app.applied('emdha')), true);
  assert.deepEqual(settings.pending, []);
  assert.equal(app.urgent(), 0);
  assert.equal(app.applied('emdha').status, 'Applied');
});

test('says when there is no address to remind', async () => {
  await join();
  await app.record({ slug: 'no-mail-here', name: 'Quiet' }, 'Company site');
  assert.equal((await letters.prepareAgain(app.applied('no-mail-here'))).why, 'none');
});

test('has the same saved companies on the phone and on the site', async () => {
  screen.toggleSaved('emdha'); // before there is an account
  const email = await join();
  await app.tellSaved();
  const onSite = async () =>
    (
      await db.query('select slug from saved s join users u on u.id = s.user_id where email = $1 order by slug', [
        email,
      ])
    ).rows.map(r => r.slug);
  assert.deepEqual(await onSite(), ['emdha']);
  // the site marks another one and takes the first away
  await db.query("update saved set slug = 'elm' where slug = 'emdha'");
  await app.refresh();
  assert.deepEqual(settings.saved, ['elm']);
  // a change without the network waits, and is not lost to the older list
  p.online = false;
  screen.toggleSaved('stc');
  screen.toggleSaved('elm');
  await app.refresh();
  assert.deepEqual(settings.saved, ['stc']);
  p.online = true;
  await app.refresh();
  await app.tellSaved();
  assert.deepEqual(await onSite(), ['stc']);
  assert.deepEqual(settings.waits, {});
  await app.leave();
  assert.deepEqual(settings.saved, [], 'they leave with their owner');
  assert.equal(await app.enter(false, email, 'secret1', null), '');
  assert.deepEqual(settings.saved, ['stc'], 'and come back with them');
});

test('opens the applications without the network, and leaves none of them after signing out', async () => {
  const email = await join();
  await app.record(EMDHA, 'Company site');
  Object.assign(app.account, { email: undefined, applications: [], known: false }); // the app was closed
  p.online = false;
  await app.wake();
  assert.equal(app.account.email, email);
  assert.equal(app.account.applications.length, 1);
  assert.equal(app.account.away, true);
  p.online = true;
  await app.refresh();
  assert.equal(app.account.away, false);
  await app.leave();
  assert.ok(![...p.kept.values()].join().includes('Emdha'));
});

test('keeps the time of an interview', async () => {
  await join();
  await app.record(EMDHA, 'Company site');
  const at = new Date(Math.floor(Date.now() / 6e4) * 6e4 + 3 * 864e5).toISOString();
  assert.equal(await app.change('emdha', { meetsAt: at }), true);
  assert.equal(app.applied('emdha').status, 'Interview');
  assert.equal(Date.parse(app.applied('emdha').meetsAt), Date.parse(at));
});

test('asks about every letter that was opened, not only the last one', async () => {
  const ELM = { slug: 'elm', name: 'Elm' };
  await join();
  for (const company of [EMDHA, ELM, EMDHA]) {
    const { to, file } = await letters.prepare(company);
    await letters.openMail(company, { to, file, subject: `A job at ${company.name}`, body: 'Hello' });
  }
  assert.equal(app.urgent(), 2);
  assert.equal(app.total(), 0, 'a letter is counted when it is said to have left');
  assert.equal(await letters.sent(EMDHA, letters.waitingFor('emdha')), true);
  assert.equal(app.total(), 1);
  assert.equal(letters.waitingFor('elm').subject, 'A job at Elm');
  assert.equal(await letters.sent(ELM, letters.waitingFor('elm')), true);
  assert.equal(app.total(), 2);
  assert.equal(app.urgent(), 0);
});

test('waits for the code of a new address, also after the app was closed', async () => {
  p.codes = true;
  const email = `person${++people}@example.com`;
  assert.equal(await app.enter(true, email, 'secret1', CV, 'me.dev'), '');
  assert.deepEqual([app.account.email, app.account.proving, app.code.sent], [null, email, true]);
  assert.ok(app.code.next > Date.now() + 50_000);
  await app.wake();
  assert.equal(app.account.proving, email);
  assert.equal(await app.prove('000000'), 'wrong-code');
  assert.equal(await app.askCode(), '');
  assert.equal(await app.prove('123456'), '');
  assert.deepEqual([app.account.email, app.account.proving, app.account.cv], [email, '', NAME]);
  assert.equal(app.account.portfolio, 'https://me.dev');
});

test('lets a wrong address go, and says when a code did not leave', async () => {
  p.codes = true;
  p.sends = false;
  const email = `person${++people}@example.com`;
  await app.enter(true, email, 'secret1', CV);
  assert.equal(app.code.sent, false);
  assert.equal(await app.askCode(), 'no-code');
  assert.equal(await app.erase(), true);
  assert.deepEqual([app.account.email, app.account.proving], [null, '']);
  assert.equal((await db.query('select 1 from users where email = $1', [email])).rows.length, 0);
});

test('adds, changes and removes the portfolio', async () => {
  await join();
  assert.equal(app.account.portfolio, '');
  assert.equal(await app.setPortfolio('github.com/me'), '');
  assert.equal(app.account.portfolio, 'https://github.com/me');
  assert.equal(await app.setPortfolio('nothing'), 'bad-page');
  assert.equal(await app.setPortfolio(''), '');
  await app.refresh();
  assert.equal(app.account.portfolio, '');
});

test('knows that a letter went to an address before, also after the record was deleted', async () => {
  await join();
  assert.equal(await letters.before(EMDHA), '');
  await app.record(EMDHA, 'Email', { to: 'jobs@emdha.test', subject: 'A job' });
  await app.drop('emdha');
  assert.equal(await letters.before(EMDHA), app.account.today);
  assert.equal((await letters.prepare(EMDHA)).sentOn, app.account.today);
  p.online = false;
  assert.equal(await letters.before(EMDHA), null, 'it could not be asked');
});
