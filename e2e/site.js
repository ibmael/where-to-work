/* The site with everything outside it replaced, so that a test never reaches Google, a map server or a real mailbox. */
import { test as base, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export { expect };
const read = async name => JSON.parse(await readFile(new URL(`../desk/${name}`, import.meta.url), 'utf8'));
export const { companies } = await read('snapshot.json');
export const careers = await read('careers.json');

/** One company that publishes an email in these tests, and one that does not. */
export const WITH = companies[0],
  WITHOUT = companies[1],
  HR = 'jobs@company.test';

const STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { openmaptiles: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eee' } }],
};
/** A small CV that pdf.js can read. */
export const cv = (lines = ['Tester One', 'Frontend Developer', 'Skills', 'Angular, TypeScript, CSS']) => {
  const words = `BT /F1 14 Tf 60 760 Td 20 TL ${lines.map(l => `(${l}) Tj T*`).join(' ')} ET`;
  const parts = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${words.length}>>stream\n${words}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
  return {
    name: 'cv.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(
      `%PDF-1.4\n${parts.map((p, n) => `${n + 1} 0 obj${p}endobj`).join('\n')}\ntrailer<</Root 1 0 R/Size 6>>\n%%EOF`,
    ),
  };
};

let people = 0;
export const test = base.extend({
  /** Letters that reached "Gmail", and what it answers. */
  // eslint-disable-next-line no-empty-pattern -- Playwright reads the fixtures it needs from this pattern
  gmail: async ({}, use) => use({ letters: [], status: 200 }),
  site: async ({ page, context, gmail }, use, info) => {
    const problems = [];
    page.on('pageerror', e => problems.push(e.stack ?? String(e)));
    page.on('console', m => /Content Security Policy/.test(m.text()) && problems.push(m.text()));
    await context.route(/^https:\/\//, route => route.fulfill({ status: 204, body: '' }));
    await context.route('https://tiles.openfreemap.org/styles/**', route => route.fulfill({ json: STYLE }));
    await context.route('**/mailed.json', route => route.fulfill({ json: [WITH.slug] }));
    await context.route('**/api/mailbox**', route => route.fulfill({ json: { to: HR } }));
    await context.route('**/google.js', route =>
      route.fulfill({ contentType: 'text/javascript', body: "export const CLIENT = 'test-client';" }),
    );
    await context.route('https://accounts.google.com/gsi/client', route =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `window.google = { accounts: { oauth2: { initTokenClient: o => ({ requestAccessToken: () =>
          setTimeout(() => o.callback({ access_token: 'test', expires_in: 3600, scope: o.scope }), 20) }) } } };`,
      }),
    );
    await context.route('https://openidconnect.googleapis.com/**', route =>
      route.fulfill({ json: { email: site.email }, headers: { 'Access-Control-Allow-Origin': '*' } }),
    );
    await context.route('https://gmail.googleapis.com/**', route => {
      const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
      gmail.letters.push(route.request().postData());
      return route.fulfill({ status: gmail.status, json: {}, headers });
    });
    const panel = page.locator('#m');
    const site = {
      email: `tester.${info.workerIndex}.${Date.now()}.${++people}@gmail.com`,
      password: 'a good one',
      panel,
      async open({ lang = 'en' } = {}) {
        await page.addInitScript(
          l => localStorage.getItem('wtw-pro-lang') || localStorage.setItem('wtw-pro-lang', l),
          lang,
        );
        await page.goto('/?visitor&calm');
        await page.locator('.splash .enter').click();
        await expect(panel).toHaveClass(/\bin\b/);
      },
      async find(name) {
        await panel.locator('.find input').fill(name);
      },
      async company({ slug, name }) {
        await site.find(name.en ?? name.ar);
        await panel.locator(`.row[data-c="${slug}"]`).click();
      },
      /** Fills the form in and sends it. The code step comes next. */
      async join({ portfolio } = {}) {
        await panel.locator('.follow').click();
        const form = panel.locator('form.gate');
        await form.locator('[name=email]').fill(site.email);
        await form.locator('[name=password]').fill(site.password);
        await form.locator('input[type=file]').setInputFiles(cv());
        for (const box of await form.locator('.tick input:not([name=show])').all()) await box.check();
        if (portfolio) {
          await form.locator('[data-folio="1"]').click();
          await form.locator('[name=portfolio]').fill(portfolio);
        }
        await form.locator('.go').click();
      },
      async signUp(more) {
        await site.join(more);
        if (!process.env.NO_CODES) await panel.locator('form.gate .code').fill('123456');
        await expect(panel.locator('.who')).toContainText(site.email);
      },
      back: () => panel.locator('.back').click(),
    };
    await use(site);
    expect(problems, 'errors in the page, or addresses the security policy refused').toEqual([]);
  },
});
