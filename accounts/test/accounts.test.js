import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { handlers } from '../handlers.js';
import { prover } from '../google-proof.js';
import { move } from '../move.js';

let api,
  db,
  ip = 0;
before(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));
  api = handlers(
    async (text, values) => (await db.query(text, values)).rows,
    { elm: 'jobs@elm.test' },
    prover('our-app', async kid => (kid === 'k1' ? keys.publicKey.export({ format: 'jwk' }) : undefined)),
  );
});
const keys = generateKeyPairSync('rsa', { modulusLength: 2048 }),
  other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const word = (claims, { key = keys.privateKey, kid = 'k1', alg = 'RS256' } = {}) => {
  const now = Math.floor(Date.now() / 1000),
    part = x => Buffer.from(JSON.stringify(x)).toString('base64url'),
    text = `${part({ alg, kid })}.${part({ iss: 'https://accounts.google.com', aud: 'our-app', iat: now, exp: now + 3600, email_verified: true, ...claims })}`;
  return `${text}.${createSign('RSA-SHA256').update(text).sign(key).toString('base64url')}`;
};

const PDF = new TextEncoder().encode('%PDF-1.7 a small test file');
const form = ({ email, password, cv = PDF, name = 'My CV.pdf' }) => {
  const f = new FormData();
  f.set('email', email);
  f.set('password', password);
  if (cv) f.set('cv', new Blob([cv]), name);
  return f;
};
const ask = async (route, method, body, { cookie = '', origin = 'https://map.test', from = `10.0.0.${++ip}` } = {}) => {
  const response = await api[route][method](
    new Request('https://map.test/api', {
      method,
      body:
        route === 'account' && method === 'POST'
          ? form(body)
          : body instanceof Uint8Array
            ? body
            : body && JSON.stringify(body),
      headers: { host: 'map.test', 'x-real-ip': from, cookie, ...(origin ? { origin } : {}) },
    }),
  );
  const raw = await response.text();
  return {
    status: response.status,
    body: raw ? JSON.parse(raw) : null,
    set: response.headers.get('set-cookie') ?? '',
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  };
};
const join = async email => (await ask('account', 'POST', { email, password: 'a long enough one' })).cookie;
const one = { slug: 'elm', company: 'Elm', source: 'Email' };

test('signs up, keeps the email in lower case, and signs in again', async () => {
  const made = await ask('account', 'POST', { email: ' First@Example.com ', password: 'a long enough one' });
  assert.equal(made.status, 201);
  assert.equal(made.body.email, 'first@example.com');
  for (const word of ['HttpOnly', 'Secure', 'SameSite=Lax']) assert.match(made.set, new RegExp(word));
  assert.equal(
    (await ask('session', 'POST', { email: 'first@example.com', password: 'a long enough one' })).status,
    200,
  );
});
test('keeps neither the password nor the cookie as they are', async () => {
  const cookie = await join('hash@example.com'),
    all = JSON.stringify([
      (await db.query('select * from users')).rows,
      (await db.query('select * from sessions')).rows,
    ]);
  assert.ok(!all.includes('a long enough one') && !all.includes(cookie.split('=')[1]));
});
test('refuses a used email, a bad email and a short password', async () => {
  await join('used@example.com');
  assert.equal(
    (await ask('account', 'POST', { email: 'USED@example.com', password: 'a long enough one' })).status,
    409,
  );
  assert.equal(
    (await ask('account', 'POST', { email: 'nope', password: 'a long enough one' })).body.error,
    'bad-email',
  );
  assert.equal(
    (await ask('account', 'POST', { email: 'ok@example.com', password: 'short' })).body.error,
    'bad-password',
  );
});
test('needs a real PDF of a fair size to sign up, and leaves no account without one', async () => {
  const sign = async cv =>
      (await ask('account', 'POST', { email: 'nocv@example.com', password: 'a long enough one', cv })).body.error,
    big = new Uint8Array(3 * 1024 * 1024 + 1);
  big.set(PDF);
  assert.deepEqual(
    [await sign(null), await sign(new Uint8Array()), await sign(new TextEncoder().encode('<html>')), await sign(big)],
    ['no-cv', 'no-cv', 'not-pdf', 'big-cv'],
  );
  assert.equal((await db.query("select 1 from users where email = 'nocv@example.com'")).rows.length, 0);
});
test('gives the CV back to its owner alone, and replaces it', async () => {
  const cookie = await join('cv@example.com'),
    get = c => api.cv.GET(new Request('https://map.test/api', { headers: { cookie: c } }));
  assert.equal((await ask('applications', 'GET', undefined, { cookie })).body.cv, 'My CV.pdf');
  const file = await get(cookie);
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), PDF);
  assert.match(file.headers.get('content-disposition'), /^attachment/);
  assert.equal((await get('')).status, 401);
  assert.equal((await ask('cv', 'PUT', new TextEncoder().encode('%PDF-2 newer'), { cookie })).status, 204);
  assert.equal(await (await get(cookie)).text(), '%PDF-2 newer');
  assert.equal((await ask('applications', 'GET', undefined, { cookie })).body.cv, 'CV.pdf');
  await ask('account', 'DELETE', undefined, { cookie });
  assert.equal(
    (await db.query('select count(*)::int as n from cvs c left join users u on u.id = c.user_id where u.id is null'))
      .rows[0].n,
    0,
  );
});
test('answers a wrong password and an unknown email alike', async () => {
  await join('known@example.com');
  const wrong = await ask('session', 'POST', { email: 'known@example.com', password: 'not the password' }),
    unknown = await ask('session', 'POST', { email: 'unknown@example.com', password: 'not the password' });
  assert.deepEqual([wrong.status, wrong.body], [unknown.status, unknown.body]);
  assert.equal(wrong.status, 401);
});
test('stops guessing after ten tries', async () => {
  await join('guess@example.com');
  let last;
  for (let x = 0; x < 11; x++)
    last = await ask(
      'session',
      'POST',
      { email: 'guess@example.com', password: `guess number ${x}` },
      { from: '10.9.9.9' },
    );
  assert.equal(last.status, 429);
});
test('records, changes and removes an application', async () => {
  const cookie = await join('apps@example.com');
  assert.equal((await ask('applications', 'POST', one, { cookie })).status, 204);
  let { body } = await ask('applications', 'GET', undefined, { cookie });
  assert.equal(body.email, 'apps@example.com');
  const [a] = body.applications;
  assert.equal(a.sentOn, body.today);
  assert.equal((Date.parse(a.followUpOn) - Date.parse(a.sentOn)) / 864e5, 7);
  assert.equal((await ask('applications', 'PATCH', { slug: 'elm', status: 'Interview' }, { cookie })).status, 204);
  ({ body } = await ask('applications', 'GET', undefined, { cookie }));
  assert.deepEqual([body.applications[0].status, body.applications[0].followUpOn], ['Interview', '']);
  // A wrong press can be taken back: it waits for an answer again, and has no answer date.
  assert.equal((await ask('applications', 'PATCH', { slug: 'elm', status: 'Applied' }, { cookie })).status, 204);
  ({ body } = await ask('applications', 'GET', undefined, { cookie }));
  assert.deepEqual(
    [body.applications[0].status, body.applications[0].repliedOn, !!body.applications[0].followUpOn],
    ['Applied', '', true],
  );
  await ask('applications', 'DELETE', { slug: 'elm' }, { cookie });
  assert.equal((await ask('applications', 'GET', undefined, { cookie })).body.applications.length, 0);
});
test('keeps people apart', async () => {
  const mine = await join('mine@example.com'),
    other = await join('other@example.com');
  await ask('applications', 'POST', one, { cookie: mine });
  assert.equal((await ask('applications', 'PATCH', { slug: 'elm', status: 'Offer' }, { cookie: other })).status, 404);
  await ask('applications', 'DELETE', { slug: 'elm' }, { cookie: other });
  assert.equal((await ask('applications', 'GET', undefined, { cookie: other })).body.applications.length, 0);
  assert.equal((await ask('applications', 'GET', undefined, { cookie: mine })).body.applications[0].status, 'Applied');
});
test('brings in a browser list without changing what the account has', async () => {
  const cookie = await join('import@example.com');
  await ask('applications', 'POST', one, { cookie });
  await ask(
    'applications',
    'POST',
    {
      applications: [
        { ...one, status: 'Rejected', sentOn: '2026-01-01' },
        {
          slug: 'stc',
          company: 'stc',
          source: 'LinkedIn jobs',
          status: 'Replied',
          sentOn: '2026-01-02',
          repliedOn: '2026-01-05',
        },
      ],
    },
    { cookie },
  );
  const { applications } = (await ask('applications', 'GET', undefined, { cookie })).body;
  assert.deepEqual(
    applications.map(a => [a.slug, a.status, a.repliedOn]),
    [
      ['stc', 'Replied', '2026-01-05'],
      ['elm', 'Applied', ''],
    ],
  );
});
test('moves a tracker in, keeps two applications to one company, and can run again', async () => {
  const cookie = await join('tracker@example.com'),
    query = async (text, values) => (await db.query(text, values)).rows,
    row = {
      company: 'Elm',
      source: 'Direct email',
      status: 'Sent',
      sentOn: '2026-12-01',
      email: 'jobs@elm.test',
      person: 'Private Person',
      notes: 'private note',
      nextStep: 'Call',
    };
  const list = [
      { ...row, id: 'a1' },
      { ...row, id: 'a2', source: 'Bayt', status: 'Bounced' },
      { ...row, id: 'a3', status: 'Drafted', sentOn: '' },
      { ...row, id: 'a4', company: 'Nowhere' },
    ],
    place = a => (a.company === 'Elm' ? 'elm' : undefined);
  assert.deepEqual(await move(query, 'tracker@example.com', list, place), { moved: 3, onMap: 2, left: 1 });
  assert.equal((await ask('applications', 'PATCH', { slug: '~a1', status: 'Replied' }, { cookie })).status, 204);
  await move(query, 'tracker@example.com', [{ ...list[0], status: 'Interview' }, ...list.slice(1)], place);
  const { applications } = (await ask('applications', 'GET', undefined, { cookie })).body;
  assert.deepEqual(
    applications.map(a => [a.id, a.slug, a.status, a.nextStep]),
    [
      ['~a1', 'elm', 'Interview', 'Call'],
      ['~a2', 'elm', 'Bounced', 'Call'],
      ['~a4', null, 'Sent', 'Call'],
    ],
  );
  assert.ok(!JSON.stringify(await query('select * from applications', [])).match(/Private Person|private note/));
  await assert.rejects(move(query, 'nobody@example.com', list, place));
});
test('gives one company address at a time, to someone who is signed in', async () => {
  const get = async (slug, cookie) => {
      const r = await api.mailbox.GET(
        new Request(`https://map.test/api/mailbox?slug=${slug}`, {
          headers: { host: 'map.test', cookie: cookie ?? '' },
        }),
      );
      return [r.status, (await r.json()).to];
    },
    cookie = await join('box@example.com');
  assert.deepEqual(
    [await get('elm'), await get('elm', cookie), await get('nowhere', cookie), await get('constructor', cookie)],
    [
      [401, undefined],
      [200, 'jobs@elm.test'],
      [200, null],
      [200, null],
    ],
  );
  for (let n = 0; n < 60; n++) await get('elm', cookie);
  assert.equal((await get('elm', cookie))[0], 429);
});
test('keeps where an email went and its subject', async () => {
  const cookie = await join('sent@example.com');
  await ask('applications', 'POST', { ...one, email: 'jobs@elm.test', subject: 'طلب توظيف' }, { cookie });
  const [a] = (await ask('applications', 'GET', undefined, { cookie })).body.applications;
  assert.deepEqual([a.email, a.subject, a.source], ['jobs@elm.test', 'طلب توظيف', 'Email']);
});
test('refuses unknown values, signed-out changes and other sites', async () => {
  const cookie = await join('strict@example.com');
  assert.equal((await ask('applications', 'POST', { ...one, source: '<b>' }, { cookie })).status, 400);
  assert.equal((await ask('applications', 'PATCH', { slug: 'elm', status: 'Hacked' }, { cookie })).status, 400);
  assert.equal((await ask('applications', 'POST', one)).status, 401);
  for (const origin of ['https://evil.test', 'null', ''])
    assert.equal((await ask('applications', 'POST', one, { cookie, origin })).status, 403);
  assert.deepEqual((await ask('applications', 'GET')).body, { email: null });
});
test('signing out ends the session, and removing the account removes everything', async () => {
  const cookie = await join('gone@example.com');
  await ask('applications', 'POST', one, { cookie });
  await ask('session', 'DELETE', undefined, { cookie });
  assert.equal((await ask('applications', 'GET', undefined, { cookie })).body.email, null);
  const again = (await ask('session', 'POST', { email: 'gone@example.com', password: 'a long enough one' })).cookie;
  assert.equal((await ask('account', 'DELETE', undefined, { cookie: again })).status, 204);
  assert.equal(
    (
      await db.query(
        'select count(*)::int as n from applications a left join users u on u.id = a.user_id where u.id is null',
      )
    ).rows[0].n,
    0,
  );
  assert.equal(
    (await ask('session', 'POST', { email: 'gone@example.com', password: 'a long enough one' })).status,
    401,
  );
});
test('says it is down, and nothing more, when the database fails', async () => {
  const broken = handlers(async () => {
      throw new Error('secret address');
    }),
    log = console.error;
  console.error = () => {};
  const r = await broken.applications.GET(new Request('https://map.test/api', { headers: { cookie: '__Host-wtw=x' } }));
  console.error = log;
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { error: 'down' });
});
test('lets the owner of the address set a new password, and signs everyone else out', async () => {
  const old = await join('for.got@gmail.com'),
    email = 'for.got@gmail.com',
    password = 'brand new',
    reset = (token, more = {}) => ask('password', 'POST', { token, email, password, ...more });
  await ask('applications', 'POST', one, { cookie: old });
  const done = await reset(word({ email: 'forgot@gmail.com' }));
  assert.equal(done.status, 200);
  assert.equal((await ask('applications', 'GET', undefined, { cookie: old })).body.email, null);
  assert.equal((await ask('applications', 'GET', undefined, { cookie: done.cookie })).body.applications.length, 1);
  assert.equal((await ask('session', 'POST', { email, password: 'a long enough one' })).status, 401);
  assert.equal((await ask('session', 'POST', { email, password })).status, 200);
});
test('refuses a word that is not from Google, not for this site, old, or about someone else', async () => {
  await join('safe@gmail.com');
  await join('boss@firm.test');
  const now = Math.floor(Date.now() / 1000),
    email = 'safe@gmail.com',
    reset = async (token, to = email) =>
      (await ask('password', 'POST', { token, email: to, password: 'stolen one' })).status;
  const bad = [
    undefined,
    'a.b.c',
    word({ email }, { key: other.privateKey }),
    word({ email }, { kid: 'k2' }),
    word({ email }, { alg: 'none' }),
    word({ email, aud: 'another-app' }),
    word({ email, iss: 'https://evil.test' }),
    word({ email, iat: now - 3600 }),
    word({ email, exp: now - 1 }),
    word({ email, email_verified: false }),
    word({ email: 'someone@gmail.com' }),
    word({ email }).replace(/\.[^.]+\./, `.${Buffer.from(JSON.stringify({ email })).toString('base64url')}.`),
  ];
  for (const token of bad) assert.equal(await reset(token), 403);
  assert.equal(await reset(word({ email: 'boss@firm.test' }), 'boss@firm.test'), 403);
  assert.equal(await reset(word({ email: 'boss@firm.test', hd: 'firm.test' }), 'boss@firm.test'), 200);
  assert.equal(await reset(word({ email: 'nobody@gmail.com' }), 'nobody@gmail.com'), 404);
  assert.equal((await ask('session', 'POST', { email, password: 'a long enough one' })).status, 200);
});
test('changes a password only for someone who knows the current one', async () => {
  const cookie = await join('change@example.com'),
    second = (await ask('session', 'POST', { email: 'change@example.com', password: 'a long enough one' })).cookie,
    change = (body, as = cookie) => ask('password', 'PUT', body, { cookie: as });
  assert.equal((await change({ current: 'wrong', password: 'next one' })).body.error, 'wrong-current');
  assert.equal((await change({ current: 'a long enough one', password: 'abc' })).body.error, 'bad-password');
  assert.equal((await change({ current: 'a long enough one', password: 'next one' }, '')).status, 401);
  assert.equal((await change({ current: 'a long enough one', password: 'next one' })).status, 204);
  assert.equal((await ask('applications', 'GET', undefined, { cookie })).body.email, 'change@example.com');
  assert.equal((await ask('applications', 'GET', undefined, { cookie: second })).body.email, null);
});

test('keeps the saved companies of an account, whichever device they come from', async () => {
  const cookie = await join('saver@example.com'),
    list = async () => (await ask('applications', 'GET', undefined, { cookie })).body.saved;
  assert.deepEqual(await list(), []);
  assert.equal((await ask('saved', 'PATCH', { add: ['elm', 'stc'] }, { cookie })).status, 204);
  await ask('saved', 'PATCH', { add: ['elm', 'thiqah'], remove: ['stc'] }, { cookie });
  assert.deepEqual((await list()).sort(), ['elm', 'thiqah']);
  assert.equal((await ask('saved', 'PATCH', { add: 'elm' }, { cookie })).status, 400);
  assert.equal((await ask('saved', 'PATCH', { add: Array(1001).fill('x') }, { cookie })).status, 400);
  assert.equal((await ask('saved', 'PATCH', { add: ['elm'] })).status, 401);
  const others = await join('other-saver@example.com');
  assert.deepEqual((await ask('applications', 'GET', undefined, { cookie: others })).body.saved, []);
});

test('keeps when the interview is, and forgets it when there is none', async () => {
  const cookie = await join('meets@example.com'),
    read = async () => (await ask('applications', 'GET', undefined, { cookie })).body.applications[0],
    patch = async body => (await ask('applications', 'PATCH', { slug: 'elm', ...body }, { cookie })).status,
    at = new Date(Math.ceil(Date.now() / 1000) * 1000 + 5 * 864e5).toISOString();
  await ask('applications', 'POST', one, { cookie });
  assert.equal((await read()).meetsAt, '');
  assert.equal(await patch({ meetsAt: at }), 204);
  let a = await read();
  assert.equal(Date.parse(a.meetsAt), Date.parse(at));
  assert.equal(a.status, 'Interview');
  assert.equal(a.followUpOn, '');
  for (const meetsAt of ['tomorrow', '2026-01-01', '1999-01-01T10:00:00Z', 5])
    assert.equal(await patch({ meetsAt }), 400);
  assert.equal(await patch({ meetsAt: '' }), 204);
  a = await read();
  assert.equal(a.meetsAt, '');
  assert.equal(a.status, 'Interview');
  await patch({ meetsAt: at });
  await patch({ status: 'Rejected' });
  assert.equal((await read()).meetsAt, '');
});
