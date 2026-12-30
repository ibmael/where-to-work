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

test('opens an account only with the code that was emailed, and lets a wrong address be corrected', async ({
  site,
  page,
}) => {
  test.skip(!!process.env.NO_CODES, 'nobody is asked for a code');
  const right = site.email,
    form = site.panel.locator('form.gate');
  await site.open();
  site.email = `typo.${right}`;
  await site.join();
  await expect(form.locator('.why')).toContainText(site.email);
  await expect(form.locator('[data-do=again]')).toBeDisabled();
  await form.locator('.code').fill('111111');
  await expect(form.locator('.say')).toContainText('wrong or has expired');
  await page.reload();
  await page.locator('.splash .enter').click();
  await site.panel.locator('.follow').click();
  await expect(form.locator('h1')).toHaveText('Confirm your email');
  await form.locator('[data-do=again]').click();
  await expect(form.locator('.why')).toContainText('new code');
  await form.locator('[data-do=other]').click();
  await expect(form.locator('[name=email]')).toHaveValue(site.email);
  site.email = right;
  await site.back();
  await site.signUp();
});

test('puts the portfolio in the letters, and changes or removes it later', async ({ site }) => {
  const words = site.panel.locator('.words textarea'),
    form = site.panel.locator('form.gate'),
    write = async () => {
      await site.back();
      await site.company(WITH);
      await site.panel.locator('[data-tab=cv]').click();
      await expect(words).toHaveValue(/Angular/);
    },
    settings = async () => {
      await site.back();
      await site.panel.locator('.follow').click();
      await site.panel.locator('[data-me=folio]').click();
    };
  await site.open();
  await site.signUp({ portfolio: 'tester.dev/work' });
  await write();
  await expect(words).toHaveValue(/You can see my work here: https:\/\/tester\.dev\/work/);
  await settings();
  await form.locator('[name=portfolio]').fill('not a page');
  await form.locator('.go').click();
  await expect(form.locator('.say')).toContainText('not right');
  await form.locator('[name=portfolio]').fill('github.com/tester');
  await form.locator('.go').click();
  await expect(site.panel.locator('.who')).toContainText('github.com/tester');
  await write();
  await expect(words).toHaveValue(/github\.com\/tester/);
  await settings();
  await form.locator('[data-do=drop]').click();
  await expect(site.panel.locator('.who')).toContainText('Not added yet');
  await write();
  await expect(words).not.toHaveValue(/my work here/);
});

test('asks about an email that is not on the CV, and goes on only after a yes', async ({ site }) => {
  test.skip(!!process.env.NO_CODES, 'the step after it is the code');
  const question = site.page.locator('dialog.sure'),
    form = site.panel.locator('form.gate');
  await site.open();
  await site.join({ lines: ['Tester One', 'someone.else@gmail.com', 'Skills', 'Angular'] });
  await expect(question).toContainText(site.email);
  await question.locator('.no').click();
  await expect(question).toHaveCount(0);
  await expect(form.locator('[name=email]')).toBeFocused();
  await form.locator('.go').click();
  await question.locator('.yes').click();
  await expect(form.locator('.code')).toBeVisible();
});

test('deletes an application or the account only after a yes in the middle of the screen', async ({ site }) => {
  const question = site.page.locator('dialog.sure');
  await site.open();
  await site.signUp();
  await site.back();
  await site.company(WITH);
  await site.panel.locator('[data-tab=cv]').click();
  await site.panel.locator('.words [data-write=send]').click();
  await site.panel.locator('.mark [data-mark=show]').click();
  await site.panel.locator('[data-drop]').click();
  await expect(question).toContainText(WITH.name.en);
  await expect(question.locator('.no')).toBeFocused();
  await site.page.mouse.click(5, 5);
  await expect(question).toHaveCount(0);
  await expect(site.panel.locator('.tls .open')).toBeVisible();
  await site.panel.locator('[data-drop]').click();
  await question.locator('.yes').click();
  await expect(site.panel.locator('.tls .open')).toHaveCount(0);
  await site.panel.locator('[data-me=erase]').click();
  await expect(question).toContainText(site.email);
  await expect(question).toContainText('applications (0)');
  await site.page.keyboard.press('Escape');
  await expect(site.panel.locator('.who')).toContainText(site.email);
  await site.panel.locator('[data-me=erase]').click();
  await question.locator('.yes').click();
  await expect(site.panel.locator('form.gate')).toBeVisible();
});

test('refuses to open a second account for an email that has one, and loses nothing', async ({ site }) => {
  const form = site.panel.locator('form.gate');
  await site.open();
  await site.signUp();
  await site.back();
  await site.company(WITH);
  await site.panel.locator('[data-tab=cv]').click();
  await site.panel.locator('.words [data-write=send]').click();
  await site.panel.locator('.mark [data-mark=show]').click();
  await site.panel.locator('[data-me=leave]').click();
  await site.back();
  await site.join();
  await expect(form.locator('.say')).toContainText('already');
  await form.locator('[data-fresh=""]').click();
  await form.locator('[name=password]').fill(site.password);
  await form.locator('.go').click();
  await expect(site.panel.locator('.n1')).toContainText('1');
});
