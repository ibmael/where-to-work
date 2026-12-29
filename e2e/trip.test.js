import { readFile } from 'node:fs/promises';
import { distanceBetween } from '../desk/trip-line.js';
import { legAt, minutesOf, progress } from '../desk/trip-progress.js';
import { ahead, readRoute, sideOf } from '../desk/trip-roads.js';
import { network } from '../desk/trip-transit.js';
import { companies, expect, test } from './site.js';

const FROM = [46.7107, 24.6474],
  TO = companies.find(c => c.slug === 'emdha'),
  DOOR = [TO.longitude, TO.latitude];
const plan = network(JSON.parse(await readFile(new URL('../desk/transit.json', import.meta.url), 'utf8')), 'en');
const metro = () => plan(FROM, DOOR).find(o => o.legs.length === 3 && o.legs[1].ride?.k === 'm').legs;
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** The place on a ride that is nearest to the door. */
const besideDoor = path =>
  path
    .slice(1)
    .flatMap((p, k) => Array.from({ length: 100 }, (_, n) => between(path[k], p, n / 100)))
    .sort((a, b) => distanceBetween(a, DOOR) - distanceBetween(b, DOOR))[0];

/** A street answer with one right turn: along the longitude first, then the latitude. */
const street = (from, to) => {
  const corner = [to[0], from[1]],
    metres = (a, b) => Math.hypot((a[0] - b[0]) * 101000, (a[1] - b[1]) * 111320),
    [first, second] = [metres(from, corner), metres(corner, to)];
  return {
    distance: first + second,
    duration: (first + second) / 1.25,
    geometry: { coordinates: [from, corner, to] },
    legs: [
      {
        steps: [
          { distance: first, name: 'First Street', maneuver: { type: 'depart' } },
          { distance: second, name: 'Second Street', maneuver: { type: 'turn', modifier: 'right' } },
          { distance: 0, name: '', maneuver: { type: 'arrive' } },
        ],
      },
    ],
  };
};

test.describe('the way, without a page', () => {
  test('moves from the walk to the metro and back to the walk', () => {
    const legs = metro(),
      ride = legs[1];
    expect(legAt(legs, 0, FROM, 10)).toBe(0);
    expect(legAt(legs, 0, legs[0].path.at(-1), 10)).toBe(1);
    expect(legAt(legs, 1, ride.stopsAt[1], 10)).toBe(1);
    expect(legAt(legs, 1, ride.path.at(-1), 10)).toBe(2);
    expect(legAt(legs, 2, DOOR, 10)).toBe(2);
  });
  test('finds the visitor again when the signal was lost for the whole ride', () => {
    const legs = metro();
    expect(legAt(legs, 0, legs[2].path[0], 20)).toBe(2);
  });
  test('does not trust a rough position, and does not jump when a walk passes over the line', () => {
    const legs = metro();
    expect(legAt(legs, 0, legs[2].path[0], 900)).toBe(0);
    const memo = {};
    expect(legAt(legs, 0, between(...legs[1].stopsAt.slice(0, 2), 0.5), 10, memo)).toBe(0);
  });
  test('counts down the stops and the minutes', () => {
    const legs = metro(),
      { stopsAt, count } = legs[1];
    expect(progress(legs, 1, stopsAt[0]).stops).toBe(count);
    expect(progress(legs, 1, stopsAt.at(-2)).stops).toBe(1);
    expect(progress(legs, 1, stopsAt.at(-2)).minutes).toBeLessThan(minutesOf(legs));
  });
  test('places the turns along the street, and knows the side of the door', () => {
    const r = readRoute(street(FROM, DOOR), FROM, DOOR),
      turns = ahead(r.steps, 0);
    expect(turns.map(s => s.type)).toEqual(['turn', 'arrive']);
    expect(turns[1].at).toBeCloseTo(r.line.length, 3);
    const north = [
      [46.7, 24.7],
      [46.7, 24.701],
    ];
    expect(sideOf({ points: [...north, [46.7005, 24.701]] })).toBe('right');
    expect(sideOf({ points: [...north, [46.6995, 24.701]] })).toBe('left');
    expect(sideOf({ points: [...north, [46.7, 24.702]] })).toBe('');
  });
});

test.describe('the way, step by step', () => {
  const stand = (context, [longitude, latitude], accuracy = 10) =>
    context.setGeolocation({ longitude, latitude, accuracy });
  test.beforeEach(async ({ site, context, page }) => {
    await page.addInitScript(() => {
      window.said = [];
      speechSynthesis.getVoices = () => [];
      speechSynthesis.speak = words => window.said.push(words.text);
    });
    await context.grantPermissions(['geolocation']);
    await stand(context, FROM);
    await context.route(/routed-foot|router\.project-osrm/, route => {
      const [from, to] = new URL(route.request().url()).pathname
        .split('/')
        .at(-1)
        .split(';')
        .map(p => p.split(',').map(Number));
      return route.fulfill({
        json: { code: 'Ok', routes: [street(from, to)] },
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    });
    await site.open();
    await site.company(TO);
    await site.panel.locator('.go[data-g=me]').click();
    await expect(site.panel.locator('.legs summary').first()).toBeVisible();
  });

  test('leads from the street to the metro, and from the metro to the door', async ({ site, context, page }) => {
    const { panel } = site,
      legs = metro(),
      turn = panel.locator('.turn'),
      stop = legs[0].path.at(-1),
      off = legs[1].path.at(-1);
    await panel.locator('[data-g=start]').click();
    await expect(turn).toContainText('Turn right onto Second Street');
    await expect(panel.locator('.left')).toContainText('at the company');
    await stand(context, between(FROM, [stop[0], FROM[1]], 0.5));
    await expect(panel.locator('.left + .say')).toContainText('You are on First Street');
    await stand(context, between([stop[0], FROM[1]], stop, 0.5));
    await expect(turn).toContainText('You are at');
    await stand(context, stop);
    await expect(turn).toContainText('Take the Blue metro');
    await stand(context, legs[1].stopsAt.at(-2));
    await expect(turn).toContainText('Get off at the next stop');
    // up from the station: the walk begins from where the visitor stands
    // the metro passes this door before its station, and the trip must not end there
    await stand(context, besideDoor(legs[1].path), 30);
    await page.waitForTimeout(700);
    await expect(turn).toContainText('Get off');
    await stand(context, off);
    await expect(turn).toContainText('Turn right onto Second Street');
    await expect(panel.locator('.legs [aria-current]')).toContainText('the company door');
    await stand(context, between([DOOR[0], off[1]], DOOR, 0.5));
    await expect(turn).toContainText('The company is on your');
    await stand(context, DOOR);
    await expect(panel.locator('.big')).toHaveText('You are here');
    await expect(panel.locator('[data-g=stop]')).toHaveCount(0);
  });

  test('can be moved on by hand where there is no signal', async ({ site }) => {
    const { panel } = site;
    await panel.locator('[data-g=start]').click();
    await panel.locator('[data-g=next]').click();
    await expect(panel.locator('.turn')).toContainText('Take the Blue metro');
    await panel.locator('[data-g=next]').click();
    await expect(panel.locator('.legs [aria-current]')).toContainText('the company door');
    await panel.locator('[data-g=prev]').click();
    await expect(panel.locator('.turn')).toContainText('Take the Blue metro');
  });

  test('keeps the button under the finger while the position changes', async ({ site, context, page }) => {
    const { panel } = site;
    await panel.locator('[data-g=start]').click();
    await expect(panel.locator('.turn')).toContainText('Turn right');
    const before = await panel.locator('.turn b').textContent(),
      box = await panel.locator('[data-g=stop]').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await stand(context, between(FROM, [metro()[0].path.at(-1)[0], FROM[1]], 0.6));
    await expect(panel.locator('.turn b')).not.toHaveText(before);
    await page.mouse.up();
    await expect(panel.locator('[data-g=start]')).toBeVisible();
  });

  test('the back button of the browser stops the trip, then closes the company', async ({ site, page }) => {
    const { panel } = site;
    await panel.locator('[data-g=start]').click();
    await expect(panel.locator('[data-g=stop]')).toBeVisible();
    await page.goBack();
    await expect(panel.locator('[data-g=start]')).toBeVisible();
    await page.goBack();
    await expect(panel.locator('.market')).toBeVisible();
  });

  test('reads each direction aloud once, until it is told to be quiet', async ({ site, context, page }) => {
    const { panel } = site,
      said = () => page.evaluate(() => window.said);
    await panel.locator('[data-g=start]').click();
    await expect.poll(said).toEqual([expect.stringContaining('Turn right onto Second Street')]);
    const stop = metro()[0].path.at(-1);
    await stand(context, between(FROM, [stop[0], FROM[1]], 0.5));
    await expect(panel.locator('.left + .say')).toContainText('You are on First Street');
    expect(await said()).toHaveLength(1);
    await panel.locator('[data-g=voice]').click();
    await stand(context, stop);
    await expect(panel.locator('.turn')).toContainText('Take the Blue metro');
    expect(await said()).toHaveLength(1);
  });

  test('offers the way back after the map was moved', async ({ site, page }) => {
    const { panel } = site;
    await panel.locator('[data-g=start]').click();
    await expect(panel.locator('[data-g=centre]')).toHaveCount(0);
    const map = await panel.locator('.stage').boundingBox(),
      x = map.x + (map.width > 700 ? 900 : 200);
    await page.mouse.move(x, map.y + 300);
    await page.mouse.down();
    await page.mouse.move(x + 90, map.y + 340, { steps: 4 });
    await page.mouse.up();
    await panel.locator('[data-g=centre]').click({ timeout: 9000 });
    await expect(panel.locator('[data-g=centre]')).toHaveCount(0);
    await expect(panel.locator('[data-g=stop]')).toBeVisible();
  });
});
