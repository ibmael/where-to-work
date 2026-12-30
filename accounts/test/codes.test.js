import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { codes } from '../codes.js';
import { handlers } from '../handlers.js';

const SITE = 'https://map.test',
  PDF = new TextEncoder().encode('%PDF-1.7 a small test file');
let db, api, plain, answer, asked;
before(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));
  await db.exec('create schema neon_auth; create table neon_auth."user" (email text)');
  const query = async (text, values) => (await db.query(text, values)).rows;
  // the sign-in service, as it answers over the network
  const get = async (url, o) => {
    const path = url.replace('https://auth.test/', ''),
      body = JSON.parse(o.body);
    asked.push([path, body, o.headers.Origin]);
    if (answer) return new Response('{}', { status: answer });
    if (path === 'sign-in/email-otp') {
      if (body.otp !== '246810') return new Response('{}', { status: 400 });
      await db.query('insert into neon_auth."user" values ($1)', [body.email]);
    }
    return new Response('{}');
  };
  api = handlers(query, { elm: 'jobs@elm.test' }, async token => (token === 'google' ? 'by.google@gmail.com' : null), {
    codes: codes({ base: 'https://auth.test', site: SITE, query, get }),
    dead: ['Gone@old.test'],
  });
  plain = handlers(query, {}, undefined, { dead: ['Gone@old.test'] });
});
let ip = 0;
const ask = async (route, method, body, { cookie = '', from = `10.1.0.${++ip}`, by = api } = {}) => {
  if (route === 'account' && method === 'POST') {
    const form = new FormData();
    for (const [k, v] of Object.entries(body)) form.set(k, v);
    form.set('cv', new Blob([PDF]), 'CV.pdf');
    body = form;
  } else body = body && JSON.stringify(body);
  const r = await by[route][method](
    new Request(`${SITE}/api`, {
      method,
      body,
      headers: { host: 'map.test', origin: SITE, 'x-real-ip': from, cookie },
    }),
  );
  return {
    status: r.status,
    body: await r.json().catch(() => null),
    cookie: r.headers.get('set-cookie')?.split(';')[0],
  };
};
const start = () => {
  answer = 0;
  asked = [];
};
const join = (email, more) => ask('account', 'POST', { email, password: 'secret1', ...more });
const read = async cookie => (await ask('applications', 'GET', undefined, { cookie })).body;

test('opens an account only when its code is written, and leaves no copy with the sign-in service', async () => {
  start();
  const { status, body, cookie } = await join('new@example.com'),
    put = async code => (await ask('code', 'PUT', { code }, { cookie })).body?.error;
  assert.deepEqual([status, body.unproved, body.sent], [201, true, true]);
  assert.deepEqual(asked, [['email-otp/send-verification-otp', { email: 'new@example.com', type: 'sign-in' }, SITE]]);
  assert.deepEqual(await read(cookie), { email: 'new@example.com', unproved: true, applications: [], saved: [] });
  for (const [route, method, b] of [
    ['applications', 'POST', { slug: 'elm', company: 'Elm', source: 'Email' }],
    ['mailbox', 'GET'],
    ['cv', 'GET'],
    ['saved', 'PATCH', { add: ['elm'] }],
    ['account', 'PATCH', { portfolio: 'me.dev' }],
  ])
    assert.equal((await ask(route, method, b, { cookie })).status, 403, `${route} ${method}`);
  assert.equal(await put('111111'), 'wrong-code');
  assert.equal(await put('letters'), 'wrong-code');
  assert.equal(asked.length, 2, 'what cannot be a code is not asked about');
  assert.equal(await put(' 246810 '), undefined);
  assert.equal((await read(cookie)).cv, 'CV.pdf');
  assert.equal((await db.query('select * from neon_auth."user"')).rows.length, 0);
});
test('keeps the account when the code could not leave, and sends another one', async () => {
  start();
  answer = 500;
  const log = console.error;
  console.error = () => {};
  const { status, body, cookie } = await join('later@example.com');
  assert.deepEqual([status, body.sent], [201, false]);
  assert.equal((await ask('code', 'POST', {}, { cookie })).body.error, 'no-code');
  assert.equal((await ask('code', 'PUT', { code: '246810' }, { cookie })).body.error, 'down');
  console.error = log;
  answer = 0;
  assert.equal((await ask('code', 'POST', {}, { cookie })).status, 204);
  assert.equal((await ask('code', 'PUT', { code: '246810' }, { cookie })).status, 204);
  assert.equal((await ask('code', 'POST')).status, 401);
});
test('sends one address no more than five codes in a quarter of an hour, and stops guessing', async () => {
  start();
  const { cookie } = await join('many@example.com');
  for (let n = 0; n < 4; n++) assert.equal((await ask('code', 'POST', {}, { cookie })).status, 204);
  assert.equal((await ask('code', 'POST', {}, { cookie })).status, 429);
  for (let n = 0; n < 10; n++) assert.equal((await ask('code', 'PUT', { code: '000000' }, { cookie })).status, 403);
  assert.equal((await ask('code', 'PUT', { code: '246810' }, { cookie })).status, 429);
});
test('an address that nobody proved is still free, and a proved one is not', async () => {
  start();
  const first = await join('free@example.com'),
    second = await join('free@example.com');
  assert.equal(second.status, 201);
  assert.equal((await read(first.cookie)).email, null);
  await ask('code', 'PUT', { code: '246810' }, { cookie: second.cookie });
  assert.equal((await join('free@example.com')).status, 409);
  assert.equal((await read(second.cookie)).email, 'free@example.com');
});
test('takes the word of Google for a Gmail address, for that address only', async () => {
  start();
  const mine = await join('bygoogle@gmail.com'),
    other = await join('someone@gmail.com'),
    prove = (token, cookie) => ask('code', 'PUT', { token }, { cookie });
  assert.equal((await prove('forged', mine.cookie)).body.error, 'unproven');
  assert.equal((await prove('google', other.cookie)).body.error, 'unproven');
  assert.equal((await prove('google', mine.cookie)).status, 204);
  assert.equal((await read(mine.cookie)).unproved, undefined);
});
test('someone who wrote a wrong address can sign in again to the same step, or delete the account', async () => {
  start();
  await join('typo@example.com');
  const again = await ask('session', 'POST', { email: 'typo@example.com', password: 'secret1' });
  assert.deepEqual([again.status, again.body.unproved], [200, true]);
  assert.equal((await ask('account', 'DELETE', undefined, { cookie: again.cookie })).status, 204);
  assert.equal((await read(again.cookie)).email, null);
});
test('asks for no code while the service is not set up', async () => {
  const { body, cookie } = await ask(
    'account',
    'POST',
    { email: 'plain@example.com', password: 'secret1' },
    { by: plain },
  );
  assert.equal(body.unproved, false);
  assert.equal((await ask('applications', 'GET', undefined, { cookie, by: plain })).body.cv, 'CV.pdf');
});
test('keeps a portfolio from sign-up, changes it later, and refuses what is not a page', async () => {
  const sign = async (email, portfolio) =>
      ask('account', 'POST', { email, password: 'secret1', ...(portfolio && { portfolio }) }, { by: plain }),
    { cookie } = await sign('folio@example.com', 'me.dev'),
    get = async () => (await ask('applications', 'GET', undefined, { cookie, by: plain })).body.portfolio,
    set = portfolio => ask('account', 'PATCH', { portfolio }, { cookie, by: plain });
  assert.equal(await get(), 'https://me.dev');
  assert.equal((await set('https://github.com/me?tab=repositories')).status, 200);
  assert.equal(await get(), 'https://github.com/me?tab=repositories');
  for (const bad of [
    'javascript:alert(1)',
    'nothing',
    'two words.com',
    'https://a:b@me.dev',
    5,
    `me.dev/${'x'.repeat(300)}`,
  ])
    assert.equal((await set(bad)).body.error, 'bad-page', String(bad));
  assert.equal((await set('')).body.portfolio, '');
  assert.equal(await get(), '');
  assert.equal((await sign('badfolio@example.com', 'nope')).body.error, 'bad-page');
  assert.equal((await ask('account', 'PATCH', { portfolio: 'me.dev' }, { by: plain })).status, 401);
});
test('says that a letter came back when its address is known to return them', async () => {
  const { cookie } = await ask('account', 'POST', { email: 'back@example.com', password: 'secret1' }, { by: plain }),
    o = { cookie, by: plain },
    list = async () =>
      (await ask('applications', 'GET', undefined, o)).body.applications.map(a => [a.slug, a.status, !!a.followUpOn]);
  await ask('applications', 'POST', { slug: 'old', company: 'Old', source: 'Email', email: 'gone@OLD.test' }, o);
  await ask('applications', 'POST', { slug: 'elm', company: 'Elm', source: 'Email', email: 'jobs@elm.test' }, o);
  assert.deepEqual(await list(), [
    ['elm', 'Applied', true],
    ['old', 'Bounced', false],
  ]);
  await ask('applications', 'PATCH', { slug: 'elm', status: 'Bounced' }, o);
  await ask('applications', 'PATCH', { slug: 'old', status: 'Replied' }, o);
  assert.deepEqual(await list(), [
    ['elm', 'Bounced', false],
    ['old', 'Replied', false],
  ]);
});

test('one mailbox has one account, however its Gmail address is written', async () => {
  start();
  const { cookie } = await join('one.mailbox@gmail.com');
  await ask('code', 'PUT', { code: '246810' }, { cookie });
  assert.equal(
    (await ask('applications', 'POST', { slug: 'elm', company: 'Elm', source: 'Email' }, { cookie })).status,
    204,
  );
  for (const same of ['one.mailbox@gmail.com', 'onemailbox@gmail.com', 'o.nemailbox+jobs@googlemail.com']) {
    const { status, body } = await join(same);
    assert.deepEqual([status, body.error], [409, 'taken'], same);
  }
  assert.equal((await read(cookie)).applications.length, 1);
  assert.equal((await join('another.mailbox@gmail.com')).status, 201);
});
