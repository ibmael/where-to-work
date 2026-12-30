import { HR, WITH, expect, test } from './site.js';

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
