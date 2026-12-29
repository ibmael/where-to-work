/* One account on two devices: what is done on one is there on the other. */
import { WITH, WITHOUT, expect, test } from './site.js';

/** What the phone app asks, with the session of the same person. */
const phone = (page, path, method, body) =>
  page.evaluate(
    async ([path, method, body]) =>
      (
        await fetch(`/api/${path}`, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      ).status,
    [path, method, body],
  );
const account = page => page.evaluate(async () => (await fetch('/api/applications')).json());

test('brings the companies saved before signing in, and those saved on the phone', async ({ site, page }) => {
  await site.open();
  await site.company(WITH);
  await site.panel.locator('.keep').click();
  await site.back();
  await site.signUp();
  await expect.poll(async () => (await account(page)).saved).toEqual([WITH.slug]);

  expect(await phone(page, 'saved', 'PATCH', { add: [WITHOUT.slug], remove: [WITH.slug] })).toBe(204);
  await page.reload();
  await page.locator('.splash .enter').click();
  await expect(site.panel).toHaveClass(/\bin\b/);
  await site.company(WITHOUT);
  await expect(site.panel.locator('.keep')).toHaveAttribute('aria-pressed', 'true');
  await site.back();
  await site.company(WITH);
  await expect(site.panel.locator('.keep')).toHaveAttribute('aria-pressed', 'false');
});

test('leaves no saved companies behind for the next person', async ({ site, page }) => {
  await site.open();
  await site.signUp();
  await phone(page, 'saved', 'PATCH', { add: [WITH.slug] });
  await page.reload();
  await page.locator('.splash .enter').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('wtw-pro-saved'))).toContain(WITH.slug);
  await site.panel.locator('.follow').click();
  await site.panel.locator('[data-me=leave]').click();
  await expect(site.panel.locator('form.gate')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('wtw-pro-saved'))).toBe('[]');
});

test('sets the time of an interview in Riyadh, and shows one that was set on the phone', async ({ site, page }) => {
  await site.open();
  await site.signUp();
  await phone(page, 'applications', 'POST', { slug: WITH.slug, company: 'First company', source: 'Company site' });
  await phone(page, 'applications', 'PATCH', { slug: WITH.slug, status: 'Interview' });
  await page.reload();
  await page.locator('.splash .enter').click();
  await site.panel.locator('.follow').click();
  await site.panel.locator('.need.urgent').click();
  const day = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  await site.panel.locator('[data-meets]').fill(`${day}T10:30`);
  await site.panel.locator('[data-set=meets]').click();
  await expect.poll(async () => (await account(page)).applications[0].meetsAt).toBe(`${day}T07:30:00Z`);
  await expect(site.panel.locator('[data-meets]')).toHaveValue(`${day}T10:30`);
  await expect(site.panel.locator('.need.urgent')).toContainText('10:30');
  await site.panel.screenshot({ path: 'test-results/interview.png' });
  await site.panel.locator('[data-set=unmeet]').click();
  await expect.poll(async () => (await account(page)).applications[0].meetsAt).toBe('');
});
