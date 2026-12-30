import { WITH, WITHOUT, careers, companies, expect, test } from './site.js';

test('finds companies in either language', async ({ site }) => {
  await site.open();
  await expect(site.panel.locator('.found')).toHaveText(`${companies.length.toLocaleString('en')} companies`);
  const both = companies.find(c => c.name.ar && c.name.en && c.name.ar !== c.name.en);
  for (const name of [both.name.ar, both.name.en]) {
    await site.find(name);
    await expect(site.panel.locator(`.row[data-c="${both.slug}"]`)).toBeVisible();
  }
  await site.find('no such company');
  await expect(site.panel.locator('.found')).toHaveText('0 companies');
});

test('says which companies publish an email, and filters by it', async ({ site }) => {
  await site.open();
  await expect(site.panel.locator(`.row[data-c="${WITH.slug}"] .at`)).toHaveText('Has an email');
  await expect(site.panel.locator(`.row[data-c="${WITHOUT.slug}"] .at`)).toHaveText('No email');
  await site.panel.locator('[data-also=mail]').click();
  await expect(site.panel.locator('.row')).toHaveCount(1);
});

test('opens a company with its careers page, and goes back to the list', async ({ site }) => {
  await site.open();
  const c = companies.find(x => careers[x.slug]?.careers);
  await site.company(c);
  await expect(site.panel.locator('.ticket h2')).toHaveText(c.name.en);
  await expect(site.panel.getByRole('link', { name: 'Careers page' })).toHaveAttribute('href', careers[c.slug].careers);
  await site.back();
  await expect(site.panel.locator('.market')).toBeVisible();
});

test('opens even when what the browser kept is broken', async ({ site, page }) => {
  await page.addInitScript(() => {
    for (const key of ['wtw-pro-saved', 'wtw-sent', 'wtw-pro-ride']) localStorage.setItem(key, '{broken');
  });
  await site.open();
  await expect(site.panel.locator('.row').first()).toBeVisible();
});

test('keeps the open company when the language changes', async ({ site, page }) => {
  await site.open();
  await site.company(WITH);
  await site.panel.locator('.tongue').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(site.panel.locator('.ticket h2')).toHaveText(WITH.name.ar ?? WITH.name.en);
});
