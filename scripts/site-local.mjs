// Runs the public site on this computer with accounts, on a database that lives in memory and is empty again after each start.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '../accounts/node_modules/@electric-sql/pglite/dist/index.js';
import { handlers } from '../accounts/handlers.js';
import { prover } from '../accounts/google-proof.js';

const root = fileURLToPath(new URL('../site/public', import.meta.url)),
  port = +(process.argv[2] ?? 4340);
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};
/** The same security headers as the live site, so that a blocked address shows up here first. */
const { headers } = JSON.parse(await readFile(new URL('../site/vercel.json', import.meta.url), 'utf8'));
const HEADERS = Object.fromEntries(headers[0].headers.map(({ key, value }) => [key, value]));
const db = new PGlite();
await db.exec(await readFile(new URL('../accounts/schema.sql', import.meta.url), 'utf8'));
// for the tests: `kill -USR2` lets nine days pass, so that a company is late with its answer
if (process.platform !== 'win32')
  process.on('SIGUSR2', () =>
    db
      .exec('update applications set sent_on = sent_on - 9, follow_up_on = follow_up_on - 9')
      .then(() => console.log('nine days')),
  );
const boxes = await import('../site/lib/mailboxes.js');
const api = handlers(
  async (text, values) => (await db.query(text, values)).rows,
  // the browser tests bring companies of their own
  { ...boxes.default, ...JSON.parse(process.env.TEST_BOXES ?? '{}') },
  prover((await import('../site/lib/google.js')).CLIENT),
  // no email leaves this computer: the code is always 123456. With NO_CODES nobody is asked for one.
  {
    dead: [...boxes.dead, 'returned@company.test'],
    codes: process.env.NO_CODES ? null : { send: async () => true, check: async (email, code) => code === '123456' },
  },
);

let visit = 0;
createServer(async (request, response) => {
  const { pathname, search } = new URL(request.url, `http://localhost:${port}`),
    run = api[pathname.replace(/^\/api\//, '')]?.[request.method];
  if (pathname.startsWith('/api/')) {
    if (!run) return response.writeHead(404).end();
    const parts = [];
    for await (const part of request) parts.push(part);
    const answer = await run(
      new Request(`http://localhost:${port}${pathname}${search}`, {
        method: request.method,
        // every request counts as another visitor, or a run of the tests would reach the limits of one
        headers: { ...request.headers, 'x-real-ip': `local-${++visit}` },
        body: parts.length ? Buffer.concat(parts) : undefined,
      }),
    );
    return response
      .writeHead(answer.status, Object.fromEntries(answer.headers))
      .end(Buffer.from(await answer.arrayBuffer()));
  }
  const file = resolve(root, `.${decodeURIComponent(pathname === '/' ? '/index.html' : pathname)}`);
  if (!file.startsWith(root + sep)) return response.writeHead(404).end();
  try {
    const data = await readFile(file);
    response
      .writeHead(200, {
        ...HEADERS,
        'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      })
      .end(data);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/?visitor`));
