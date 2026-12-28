import { WITH, expect, test } from './site.js';

for (const lang of ['ar', 'en'])
  test(`nothing runs off the side (${lang})`, async ({ site, page }) => {
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await site.open({ lang });
    expect(await over()).toBeLessThanOrEqual(0);
    await site.company(WITH);
    expect(await over()).toBeLessThanOrEqual(0);
    await site.panel.locator('[data-tab=cv]').click();
    expect(await over()).toBeLessThanOrEqual(0);
    await site.back();
    await site.panel.locator('.follow').click();
    expect(await over()).toBeLessThanOrEqual(0);
  });

test('shows the way by metro and by car', async ({ site, page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 24.7136, longitude: 46.6753 });
  await context.route('https://router.project-osrm.org/**', route => {
    const line = [
      [46.6753, 24.7136],
      [WITH.longitude, WITH.latitude],
    ];
    const steps = [{ distance: 9000, name: 'King Fahd Road', maneuver: { type: 'depart' } }];
    const answer = { distance: 9000, duration: 900, geometry: { coordinates: line }, legs: [{ steps }] };
    return route.fulfill({ json: { routes: [answer] }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await site.open();
  await site.company(WITH);
  await site.panel.locator('.go[data-g=me]').click();
  await expect(site.panel.locator('.ways')).toBeVisible();
  await site.panel.locator('[data-g=car]').click();
  await expect(site.panel.locator('[data-g=car]')).toContainText('15');
  await site.panel.locator('[data-g=close]').click();
  await expect(site.panel.locator('.ways')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wtw-pro-ride')))).toBe('car');
});
