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
  await expect(site.panel.locator('.tl')).toContainText([WITH.name.en]);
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
