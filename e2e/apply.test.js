import { HR, RETURNS, SHARES, WITH, expect, test } from './site.js';

const letter = async site => {
  await site.open();
  await site.signUp();
  await site.back();
  await site.company(WITH);
  await site.panel.locator('[data-tab=cv]').click();
  await expect(site.panel.locator('.words textarea')).toHaveValue(/Angular/);
};

test('sends one letter with the CV, records it, and shows it in the dashboard', async ({ site, gmail }) => {
  await letter(site);
  await site.panel.locator('.words [data-write=send]').click();
  await expect(site.panel.locator('.cheer')).toBeVisible();
  await expect(site.panel.locator('.mark [data-mark=show]')).toBeVisible();
  expect(gmail.letters).toHaveLength(1);
  expect(gmail.letters[0]).toContain(`To: ${HR}`);
  expect(gmail.letters[0]).toContain('filename="cv.pdf"');
  await site.panel.locator('.mark [data-mark=show]').click();
  await expect(site.panel.locator('.tls .open')).toContainText(WITH.name.en);
});

test('says why a letter did not leave, keeps it, and records nothing', async ({ site, gmail }) => {
  gmail.status = 500;
  await letter(site);
  await site.panel.locator('.words textarea').fill('My own words about Angular');
  await site.panel.locator('.words [data-write=send]').click();
  await expect(site.panel.locator('.words .result')).not.toBeEmpty();
  await expect(site.panel.locator('.words textarea')).toHaveValue('My own words about Angular');
  await expect(site.panel.locator('.words [data-write=send]')).toBeEnabled();
  await site.back();
  await site.find('');
  await site.panel.locator('[data-mode=sent]').click();
  await expect(site.panel.locator('.row')).toHaveCount(0);
});

test('counts every application on the button of the dashboard, and marks a letter that came back', async ({ site }) => {
  const count = site.panel.locator('.n1');
  await letter(site);
  await site.panel.locator('.words [data-write=send]').click();
  await expect(site.panel.locator('.mark [data-mark=show]')).toBeVisible();
  await site.back();
  await expect(count).toContainText('1');
  await expect(count).not.toHaveClass(/due/);
  // the company is still written in the search of the map, and it must not hide anything in the dashboard
  const search = site.panel.locator('.find input');
  await site.find('nothing like this');
  await site.panel.locator('.follow').click();
  await site.panel.locator('[data-tab=all]').click();
  await expect(search).toHaveValue('');
  await site.find(WITH.name.ar);
  if (!(await site.panel.locator('.tls .open').count())) await site.panel.locator('.tl').click();
  await site.panel.locator('[data-set=Bounced]').click();
  await expect(site.panel.locator('.tls .st')).toHaveClass(/Bounced/);
  await site.back();
  await expect(search).toHaveValue('nothing like this');
  await expect(count).toContainText('1');
});

const words = site => site.panel.locator('.words'),
  send = site => words(site).locator('[data-write=send]'),
  question = site => site.page.locator('dialog.sure'),
  open = async (site, company) => {
    await site.back();
    await site.company(company);
    await site.panel.locator('[data-tab=cv]').click();
  };

test('asks before a second letter to one address, also after the record was deleted', async ({ site, gmail }) => {
  await letter(site);
  await send(site).click();
  await site.panel.locator('.mark [data-mark=drop]').click();
  await question(site).locator('.yes').click();
  await expect(words(site).locator('.before')).toContainText('already wrote');
  await send(site).click();
  await expect(question(site)).toContainText('already wrote');
  await question(site).locator('.no').click();
  await expect(question(site)).toHaveCount(0);
  expect(gmail.letters).toHaveLength(1);
  // another company on the map with the same address
  await open(site, SHARES);
  await send(site).click();
  await expect(question(site)).toContainText('already wrote');
  await site.page.keyboard.press('Escape');
  await expect(question(site)).toHaveCount(0);
  expect(gmail.letters).toHaveLength(1);
  await send(site).click();
  await question(site).locator('.yes').click();
  await expect(site.panel.locator('.mark [data-mark=show]')).toBeVisible();
  expect(gmail.letters).toHaveLength(2);
});

test('does not remember a letter that Gmail refused, and remembers one that may have left', async ({ site, gmail }) => {
  gmail.status = 429;
  await letter(site);
  await send(site).click();
  await expect(words(site).locator('.result')).toContainText('Gmail');
  gmail.status = 500;
  await send(site).click();
  await expect.poll(() => gmail.letters.length).toBe(2);
  await expect(send(site)).toBeEnabled();
  gmail.status = 200;
  await send(site).click();
  await expect(question(site)).toContainText('already wrote');
  expect(gmail.letters).toHaveLength(2);
});

test('does not offer an address that returns letters', async ({ site }) => {
  await letter(site);
  await open(site, RETURNS);
  await expect(words(site).locator('[data-write=copy]')).toBeVisible();
  await expect(send(site)).toHaveCount(0);
});

test('sends nothing when it could not check, and works again afterwards', async ({ site, gmail, context }) => {
  await letter(site);
  await context.route('**/api/mailbox', route => route.abort());
  await send(site).click();
  await expect(words(site).locator('.result')).toContainText('could not check');
  expect(gmail.letters).toHaveLength(0);
  await context.unroute('**/api/mailbox');
  await send(site).click();
  await expect(site.panel.locator('.mark [data-mark=show]')).toBeVisible();
  expect(gmail.letters).toHaveLength(1);
});

test('asks before the letter opens in Gmail for the second time', async ({ site, page }) => {
  await letter(site);
  await send(site).click();
  await site.panel.locator('.mark [data-mark=drop]').click();
  await question(site).locator('.yes').click();
  const around = words(site).locator('[data-write=around]'),
    opened = () => page.evaluate(() => window.opened.length);
  await page.evaluate(() => {
    window.opened = [];
    window.open = url => window.opened.push(url);
  });
  await around.evaluate(b => (b.hidden = false));
  await around.click();
  await expect(question(site)).toContainText('already wrote');
  expect(await opened()).toBe(0);
  await question(site).locator('.yes').click();
  await expect.poll(opened).toBe(1);
});
