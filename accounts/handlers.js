import { mailboxOf } from './google-proof.js';
import { checkPassword, digest, hashPassword, newToken } from './passwords.js';

const COOKIE = '__Host-wtw',
  DAYS = 30,
  MAX_APPLICATIONS = 2000,
  MAX_SAVED = 1000,
  MAX_BODY = 400_000,
  MAX_CV = 3 * 1024 * 1024;
const SOURCES = ['Company site', 'Email', 'LinkedIn jobs'];
const STATUSES = ['Applied', 'Replied', 'Interview', 'Offer', 'Rejected', 'Bounced'];
const TODAY = "(now() at time zone 'Asia/Riyadh')::date";

class Refused extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const reply = (status, body, headers = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
  });
const cookie = (value, age) => ({
  'Set-Cookie': `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`,
});
const tokenOf = request =>
  (request.headers.get('cookie') ?? '')
    .split(/;\s*/)
    .find(part => part.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
const text = (value, max) => (typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : null);
/** A moment with its zone, within a few years. */
const moment = value => {
  const at =
    typeof value === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN;
  return Math.abs(at - Date.now()) < 3 * 366 * 864e5 ? new Date(at).toISOString() : null;
};
const slugs = list => {
  if (list === undefined) return [];
  if (!Array.isArray(list) || list.length > MAX_SAVED || !list.every(s => text(s, 200)))
    throw new Refused(400, 'bad-request');
  return [...new Set(list)];
};
/** The address of a page, with https when it was left out. '' means there is none. */
const page = value => {
  if (value === undefined || value === null || value === '') return '';
  const said = text(value, 300);
  try {
    const { protocol, hostname, username, href } = new URL(/^[a-z]+:/i.test(said) ? said : `https://${said}`);
    if (/^https?:$/.test(protocol) && /^[^.\s]+(\.[^.\s]+)+$/.test(hostname) && !username && href.length <= 300)
      return href.replace(/^(https?:\/\/[^/]+)\/$/, '$1');
  } catch {
    /* refused below */
  }
  throw new Refused(400, 'bad-page');
};
const day = value => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && !Number.isNaN(Date.parse(value)) ? value : null);

async function bodyOf(request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY) throw new Refused(413, 'too-large');
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === 'object') return body;
  } catch {
    /* refused below */
  }
  throw new Refused(400, 'bad-request');
}

function credentials({ email, password }) {
  const address = text(email, 254)?.toLowerCase();
  if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) throw new Refused(400, 'bad-email');
  if (typeof password !== 'string' || password.length < 6 || password.length > 200)
    throw new Refused(400, 'bad-password');
  return { email: address, password };
}

/** Takes PDF files only, by what is in them and not by what they are called. */
function cv(bytes, name) {
  if (!bytes.length) throw new Refused(400, 'no-cv');
  if (bytes.length > MAX_CV) throw new Refused(413, 'big-cv');
  if (bytes.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Refused(400, 'not-pdf');
  const clean = String(name ?? '')
    .replace(/[\p{Cc}\p{Cf}\\/:*?"<>|]/gu, ' ')
    .trim()
    .slice(-120);
  return { name: /\.pdf$/i.test(clean) ? clean : `${clean || 'CV'}.pdf`, data: bytes.toString('base64') };
}

/** Refuses a body that says it is far too large before reading it. */
const fits = request => {
  if (+(request.headers.get('content-length') ?? 0) > MAX_CV + 20_000) throw new Refused(413, 'big-cv');
};

function application(a) {
  const slug = text(a?.slug, 200),
    company = text(a?.company, 300);
  if (!slug || !company || !SOURCES.includes(a.source)) throw new Refused(400, 'bad-request');
  return {
    slug,
    company,
    source: a.source,
    email: text(a.email, 254) ?? '',
    subject: text(a.subject, 200) ?? '',
    status: STATUSES.includes(a.status) ? a.status : 'Applied',
    sent_on: day(a.sentOn),
    replied_on: day(a.repliedOn),
    follow_up_on: day(a.followUpOn),
  };
}

/** `query(sql, values)` resolves to rows; the same handlers run on Neon and on the local test database.
    `mailboxes` maps a company to the address it published for applicants. `prove` turns a sign-in from Google into the address it belongs to, or null.
    `codes` sends a code to an address and checks it; without it, an address is taken as it was written. `dead` holds the addresses that returned letters. */
export function handlers(query, mailboxes = {}, prove = async () => null, { codes = null, dead = [] } = {}) {
  /** Counts a try and refuses it when there were too many in the last quarter of an hour. */
  const limit = async (key, most) => {
    const [{ count }] = await query(
      `insert into attempts (key, count) values ($1, 1) on conflict (key) do update set
      count = case when attempts.since < now() - interval '15 minutes' then 1 else attempts.count + 1 end,
      since = case when attempts.since < now() - interval '15 minutes' then now() else attempts.since end returning count`,
      [digest(key)],
    );
    if (count > most) throw new Refused(429, 'too-many');
  };
  const gone = new Set(dead.map(e => e.toLowerCase()));
  /** The address a company published, unless letters to it come back. */
  const boxOf = slug =>
    Object.hasOwn(mailboxes, slug) && !gone.has(mailboxes[slug].toLowerCase()) ? mailboxes[slug] : null;
  /** The day the first letter went to an address, or ''. */
  const firstTo = async (id, to) =>
    (
      await query(
        `select to_char(first_on, 'YYYY-MM-DD') as day from letters where user_id = $1 and email = lower($2::text)`,
        [id, to],
      )
    )[0]?.day ?? '';
  const place = request => request.headers.get('x-real-ip') ?? 'local';

  const open = async id => {
    const token = newToken();
    await query(
      `insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))`,
      [digest(token), id, DAYS],
    );
    return cookie(token, DAYS * 86400);
  };
  const find = async request => {
    const token = tokenOf(request);
    return token
      ? (
          await query(
            'select u.id, u.email, u.portfolio, u.proved from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()',
            [digest(token)],
          )
        )[0]
      : undefined;
  };
  /** Until the address is shown to be theirs, a visitor may only prove it, leave, or delete the account. */
  const need = async (request, unproved) => {
    const user = await find(request);
    if (!user) throw new Refused(401, 'signed-out');
    if (!user.proved && !unproved) throw new Refused(403, 'unproved');
    return user;
  };
  const sendCode = async (email, ip) => {
    await limit(`code:${ip}`, 20);
    await limit(`code:${email}`, 5);
    return codes ? codes.send(email) : false;
  };

  const routes = {
    session: {
      async POST(request) {
        const { email, password } = credentials(await bodyOf(request)),
          ip = place(request),
          mine = `login:${email}:${ip}`;
        await limit(`login:${ip}`, 40);
        await limit(mine, 10);
        await limit(`login:${email}`, 60);
        const [user] = await query('select id, email, password, proved from users where email = $1', [email]);
        if (!(await checkPassword(password, user?.password))) throw new Refused(401, 'wrong');
        await query("delete from attempts where key = $1 or since < now() - interval '1 day'", [digest(mine)]);
        await query('delete from sessions where expires_at < now()', []);
        return reply(200, { email: user.email, unproved: !user.proved }, await open(user.id));
      },
      async DELETE(request) {
        const token = tokenOf(request);
        if (token) await query('delete from sessions where token_hash = $1', [digest(token)]);
        return reply(204, undefined, cookie('', 0));
      },
    },
    account: {
      async POST(request) {
        fits(request);
        const form = await request.formData().catch(() => {
            throw new Refused(400, 'bad-request');
          }),
          sent = form.get('cv');
        const { email, password } = credentials({ email: form.get('email'), password: form.get('password') });
        if (!sent || typeof sent === 'string') throw new Refused(400, 'no-cv');
        const file = cv(Buffer.from(await sent.arrayBuffer()), sent.name),
          portfolio = page(form.get('portfolio')),
          ip = place(request);
        await limit(`signup:${ip}`, 10);
        const secret = await hashPassword(password);
        // one mailbox has one account, also when Gmail's dots are written another way
        const [name, host] = mailboxOf(email).split('@'),
          [holder] =
            host === 'gmail.com'
              ? await query(
                  `select 1 from users where proved and split_part(email, '@', 2) in ('gmail.com', 'googlemail.com')
                  and replace(split_part(split_part(email, '@', 1), '+', 1), '.', '') = $1`,
                  [name],
                )
              : [];
        if (holder) throw new Refused(409, 'taken');
        // nobody showed that the address was theirs, so it is still free
        if (codes) await query('delete from users where email = $1 and not proved', [email]);
        const [user] = await query(
          `with u as (insert into users (email, password, portfolio, proved) values ($1, $2, $5, $6) on conflict (email) do nothing returning id, email),
          c as (insert into cvs (user_id, name, data) select id, $3, decode($4, 'base64') from u) select id, email from u`,
          [email, secret, file.name, file.data, portfolio, !codes],
        );
        if (!user) throw new Refused(409, 'taken');
        // a code that did not leave can be asked for again
        const left = codes ? await sendCode(email, ip).catch(() => false) : undefined;
        return reply(201, { email: user.email, unproved: !!codes, sent: left }, await open(user.id));
      },
      async PATCH(request) {
        const user = await need(request),
          portfolio = page((await bodyOf(request)).portfolio);
        await query('update users set portfolio = $2 where id = $1', [user.id, portfolio]);
        return reply(200, { portfolio });
      },
      async DELETE(request) {
        await query('delete from users where id = $1', [(await need(request, true)).id]);
        return reply(204, undefined, cookie('', 0));
      },
    },
    code: {
      /** Sends another one. */
      async POST(request) {
        const user = await need(request, true);
        if (user.proved) return reply(204);
        if (!(await sendCode(user.email, place(request)))) throw new Refused(503, 'no-code');
        return reply(204);
      },
      /** The code from the email, or Google's word for the address. */
      async PUT(request) {
        const user = await need(request, true),
          { code, token } = await bodyOf(request);
        if (user.proved) return reply(204);
        await limit(`prove:${user.id}`, 10);
        if (token) {
          const proved = await prove(token);
          if (!proved || mailboxOf(proved) !== mailboxOf(user.email)) throw new Refused(403, 'unproven');
        } else {
          const right = codes ? await codes.check(user.email, String(code ?? '').trim()) : null;
          if (right === null) throw new Refused(503, 'down');
          if (!right) throw new Refused(403, 'wrong-code');
        }
        await query('update users set proved = true where id = $1', [user.id]);
        return reply(204);
      },
    },
    password: {
      /** For someone who forgot it: Google says the address is theirs, and the new password signs everyone else out. */
      async POST(request) {
        const body = await bodyOf(request),
          { email, password } = credentials(body),
          ip = place(request);
        await limit(`reset:${ip}`, 20);
        const proved = await prove(body.token);
        if (!proved || mailboxOf(proved) !== mailboxOf(email)) throw new Refused(403, 'unproven');
        const [user] = await query(
          `with u as (update users set password = $2, proved = true where email = $1 returning id, email), s as (delete from sessions where user_id in (select id from u)) select id, email from u`,
          [email, await hashPassword(password)],
        );
        if (!user) throw new Refused(404, 'no-account');
        await query('delete from attempts where key = any($1)', [
          [digest(`login:${email}`), digest(`login:${email}:${ip}`)],
        ]);
        return reply(200, { email: user.email }, await open(user.id));
      },
      /** For someone who is signed in and knows it. This visit stays open, the others close. */
      async PUT(request) {
        const user = await need(request),
          { current, password } = await bodyOf(request);
        const next = credentials({ email: user.email, password }).password;
        await limit(`change:${user.id}`, 10);
        const [{ password: stored }] = await query('select password from users where id = $1', [user.id]);
        if (typeof current !== 'string' || current.length > 200 || !(await checkPassword(current, stored)))
          throw new Refused(403, 'wrong-current');
        await query('update users set password = $2 where id = $1', [user.id, await hashPassword(next)]);
        await query('delete from sessions where user_id = $1 and token_hash <> $2', [
          user.id,
          digest(tokenOf(request)),
        ]);
        return reply(204);
      },
    },
    cv: {
      /** Only ever the visitor's own file. */
      async GET(request) {
        const [file] = await query(`select name, encode(data, 'base64') as data from cvs where user_id = $1`, [
          (await need(request)).id,
        ]);
        if (!file) throw new Refused(404, 'no-cv');
        return new Response(Buffer.from(file.data, 'base64'), {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, c => `%${c.charCodeAt(0).toString(16)}`)}`,
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      },
      async PUT(request) {
        const user = await need(request);
        fits(request);
        await limit(`cv:${user.id}`, 20);
        let name = '';
        try {
          name = decodeURIComponent(request.headers.get('x-file-name') ?? '');
        } catch {
          /* it gets a plain name */
        }
        const file = cv(Buffer.from(await request.arrayBuffer()), name);
        await query(
          `insert into cvs (user_id, name, data) values ($1, $2, decode($3, 'base64')) on conflict (user_id) do update set name = excluded.name, data = excluded.data, updated_at = now()`,
          [user.id, file.name, file.data],
        );
        return reply(204);
      },
    },
    mailbox: {
      /** One company at a time, for someone who is signed in and applying. The whole list is never given out. */
      async GET(request) {
        const user = await need(request),
          slug = new URL(request.url).searchParams.get('slug') ?? '';
        await limit(`mailbox:${user.id}`, 60);
        const to = boxOf(slug);
        return reply(200, { to, sentOn: to ? await firstTo(user.id, to) : '' });
      },
      /** Asked just before a letter leaves, and remembers it. A second letter to the same address needs `again`.
          It is one step in the database, so that two open pages cannot both be the first. */
      async POST(request) {
        const user = await need(request),
          { slug, again } = await bodyOf(request),
          to = boxOf(text(slug, 200) ?? '');
        await limit(`letter:${user.id}`, 60);
        if (!to) throw new Refused(404, 'no-address');
        const [first] = await query(
          `insert into letters (user_id, email, first_on) values ($1, lower($2::text), ${TODAY}) on conflict do nothing returning email`,
          [user.id, to],
        );
        if (first) return reply(200, { first: true });
        if (again === true) return reply(200, { first: false });
        return reply(409, { error: 'sent-before', sentOn: await firstTo(user.id, to) });
      },
      /** The letter did not leave after all. Only what was remembered a moment ago can be forgotten. */
      async DELETE(request) {
        const user = await need(request),
          { slug } = await bodyOf(request);
        await query(
          `delete from letters where user_id = $1 and email = lower($2::text) and kept_at > now() - interval '15 minutes'`,
          [user.id, boxOf(text(slug, 200) ?? '') ?? ''],
        );
        return reply(204);
      },
    },
    saved: {
      /** Tells the account what was marked and unmarked since the last time, so that two devices never write over each other. */
      async PATCH(request) {
        const user = await need(request),
          body = await bodyOf(request),
          add = slugs(body.add),
          remove = slugs(body.remove);
        await query('delete from saved where user_id = $1 and slug = any($2::text[])', [user.id, remove]);
        await query(
          `insert into saved (user_id, slug) select $1::bigint, s from unnest($2::text[]) as s
          where (select count(*) from saved where user_id = $1::bigint) + cardinality($2::text[]) <= ${MAX_SAVED} on conflict do nothing`,
          [user.id, add],
        );
        return reply(204);
      },
    },
    applications: {
      /** Being signed out is a normal answer here: the map asks once for every visitor. */
      async GET(request) {
        const user = await find(request);
        if (!user) return reply(200, { email: null });
        if (!user.proved) return reply(200, { email: user.email, unproved: true, applications: [], saved: [] });
        const applications = await query(
          `select slug as id, coalesce(nullif(place, ''), case when slug not like '~%' then slug end) as slug, company, source, status, email, subject, reply, next_step as "nextStep", to_char(sent_on, 'YYYY-MM-DD') as "sentOn",
          coalesce(to_char(replied_on, 'YYYY-MM-DD'), '') as "repliedOn", coalesce(to_char(follow_up_on, 'YYYY-MM-DD'), '') as "followUpOn",
          coalesce(to_char(meets_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), '') as "meetsAt"
          from applications where user_id = $1 order by sent_on, slug`,
          [user.id],
        );
        // a letter that came back is not waiting for an answer
        for (const a of applications)
          if (['Applied', 'Sent'].includes(a.status) && gone.has(a.email.toLowerCase()))
            Object.assign(a, { status: 'Bounced', followUpOn: '' });
        const [{ today, cv: name }] = await query(
          `select to_char(${TODAY}, 'YYYY-MM-DD') as today, (select name from cvs where user_id = $1) as cv`,
          [user.id],
        );
        const saved = await query('select slug from saved where user_id = $1 order by saved_at desc, slug', [user.id]);
        return reply(200, {
          email: user.email,
          cv: name,
          portfolio: user.portfolio,
          today,
          applications,
          saved: saved.map(s => s.slug),
        });
      },
      /** Records one application, or brings in a list that was kept in the browser. What the account already has stays as it is. */
      async POST(request) {
        const user = await need(request),
          body = await bodyOf(request);
        if (body.applications !== undefined && !Array.isArray(body.applications)) throw new Refused(400, 'bad-request');
        const list = [
          ...new Map(
            (
              body.applications ?? [
                {
                  slug: body.slug,
                  company: body.company,
                  source: body.source,
                  email: body.email,
                  subject: body.subject,
                },
              ]
            )
              .slice(0, MAX_APPLICATIONS)
              .map(application)
              .map(a => [a.slug, a]),
          ).values(),
        ];
        await query(
          `insert into applications (user_id, slug, company, source, email, subject, status, sent_on, replied_on, follow_up_on)
          select $1::bigint, slug, company, source, email, subject, status, coalesce(sent_on, ${TODAY}), replied_on, case when status = 'Applied' then coalesce(follow_up_on, ${TODAY} + 7) end
          from jsonb_to_recordset($2::jsonb) as a(slug text, company text, source text, email text, subject text, status text, sent_on date, replied_on date, follow_up_on date)
          where (select count(*) from applications where user_id = $1::bigint) < ${MAX_APPLICATIONS}
          on conflict (user_id, slug) do nothing`,
          [user.id, JSON.stringify(list)],
        );
        await query(
          `insert into letters (user_id, email, first_on)
          select $1::bigint, lower(email), min(coalesce(sent_on, ${TODAY})) from jsonb_to_recordset($2::jsonb) as a(source text, email text, sent_on date)
          where email <> '' and source ilike '%email%' group by lower(email)
          on conflict (user_id, email) do update set first_on = least(letters.first_on, excluded.first_on)`,
          [user.id, JSON.stringify(list)],
        );
        return reply(204);
      },
      async PATCH(request) {
        const user = await need(request),
          { slug, status, followedUp, meetsAt } = await bodyOf(request),
          meets = meetsAt !== undefined;
        if (
          !text(slug, 200) ||
          (meets ? meetsAt !== '' && !moment(meetsAt) : !followedUp && !STATUSES.includes(status))
        )
          throw new Refused(400, 'bad-request');
        // a time for the interview says that there is one
        const rows = meets
          ? await query(
              `update applications set meets_at = $3::timestamptz, status = case when $3::timestamptz is null or status = 'Offer' then status else 'Interview' end,
              replied_on = case when $3::timestamptz is null then replied_on else coalesce(replied_on, ${TODAY}) end, follow_up_on = case when $3::timestamptz is null then follow_up_on end
              where user_id = $1 and slug = $2 returning slug`,
              [user.id, slug, moment(meetsAt)],
            )
          : followedUp
            ? await query(
                `update applications set follow_up_on = ${TODAY} + 7 where user_id = $1 and slug = $2 returning slug`,
                [user.id, slug],
              )
            : await query(
                `update applications set status = $3::text, replied_on = case when $3::text not in ('Applied', 'Bounced') then coalesce(replied_on, ${TODAY}) end, follow_up_on = case when $3::text = 'Applied' then ${TODAY} + 7 end, meets_at = case when $3::text in ('Interview', 'Offer') then meets_at end where user_id = $1 and slug = $2 returning slug`,
                [user.id, slug, status],
              );
        if (!rows.length) throw new Refused(404, 'missing');
        return reply(204);
      },
      async DELETE(request) {
        const user = await need(request),
          { slug } = await bodyOf(request);
        if (!text(slug, 200)) throw new Refused(400, 'bad-request');
        await query('delete from applications where user_id = $1 and slug = $2', [user.id, slug]);
        return reply(204);
      },
    },
  };

  /** Refuses changes that another site asks for, and never shows a visitor what went wrong inside. */
  const guard = run => async request => {
    try {
      if (request.method !== 'GET') {
        let from;
        try {
          from = new URL(request.headers.get('origin')).host;
        } catch {
          /* refused below */
        }
        if (!from || from !== request.headers.get('host')) throw new Refused(403, 'other-site');
      }
      return await run(request);
    } catch (error) {
      if (error instanceof Refused) return reply(error.status, { error: error.code });
      console.error(error.message);
      return reply(503, { error: 'down' });
    }
  };
  return Object.fromEntries(
    Object.entries(routes).map(([name, methods]) => [
      name,
      Object.fromEntries(Object.entries(methods).map(([method, run]) => [method, guard(run)])),
    ]),
  );
}
