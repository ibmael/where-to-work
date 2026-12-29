import { WITH, expect, test } from './site.js';

test('asks someone who is signed out for an account first', async ({ site }) => {
  await site.open();
  await expect(site.panel.locator('.follow')).toContainText('Create an account first');
  await site.company(WITH);
  await site.panel.locator('[data-tab=cv]').click();
  await site.panel.locator('.first-in').click();
  await expect(site.panel.locator('form.gate')).toBeVisible();
});

test('signs up, changes the password, and signs in with the new one', async ({ site }) => {
  await site.open();
  await site.signUp();
  await site.panel.locator('[data-me=pass]').click();
  const form = site.panel.locator('form.gate');
  await form.locator('[name=current]').fill('not this one');
  await form.locator('[name=password]').fill('a newer one');
  await form.locator('.go').click();
  await expect(form.locator('.say')).toHaveText('The current password is wrong');
  await form.locator('[name=current]').fill(site.password);
  await form.locator('.go').click();
  await form.locator('.go[data-step]').click();
  await site.panel.locator('[data-me=leave]').click();
  await form.locator('[data-fresh=""]').click();
  await form.locator('[name=email]').fill(site.email);
  await form.locator('[name=password]').fill('a newer one');
  await form.locator('.go').click();
  await expect(site.panel.locator('.who')).toContainText(site.email);
});

test('takes someone who forgot the password in the phone app straight to that step', async ({ site, page }) => {
  await site.open();
  await page.goto('/?visitor&forgot');
  await expect(site.panel.locator('form.gate h1')).toHaveText('Forgot your password?');
});

test('says honestly that a password can only be recovered with Google', async ({ site }) => {
  await site.open();
  await site.panel.locator('.follow').click();
  const form = site.panel.locator('form.gate');
  await form.locator('[data-fresh=""]').click();
  await form.locator('[data-forgot]').click();
  await form.locator('[name=email]').fill('someone@outlook.com');
  await form.locator('.go').click();
  await expect(form.locator('.say')).toContainText('not on Google');
});
