// Goes a whole trip on an emulator with the screen off, and reads the lock-screen notification at every part of it.
// Run it from the mobile folder with an emulator open, the app installed, and Maestro in the PATH.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readCompanies } from '../../desk/company-list.js';
import { distanceBetween } from '../../desk/trip-line.js';
import { roads } from '../../desk/trip-roads.js';
import { network } from '../../desk/trip-transit.js';

const OUT = 'e2e/out';
mkdirSync(OUT, { recursive: true });
const json = name => JSON.parse(readFileSync(new URL(`../../desk/${name}.json`, import.meta.url), 'utf8'));
const run = (tool, ...args) => execFileSync(tool, args, { encoding: 'utf8', maxBuffer: 5e7 });
const adb = (...args) => run('adb', ...args);
const wait = s => new Promise(ok => setTimeout(ok, s * 1000));
const log = [];
const tell = line => (console.log(line), log.push(line));

const HOME = [46.7107, 24.6474],
  goal = readCompanies(json('snapshot'), 'ar').all.find(c => c.slug === 'emdha').at,
  plan = network(json('transit'), 'ar')(HOME, goal).find(o => o.legs[1]?.ride?.k === 'm' && o.legs.length === 3),
  [walk, ride] = plan.legs;

let here = HOME;
const stand = place => {
  here = place;
  adb('emu', 'geo', 'fix', ...place.map(x => x.toFixed(6)), '600', '12');
};
/** Moves along a line in even steps, one every two seconds. */
const go = async (points, steps) => {
  const z = points.at(-1);
  const lengths = points.slice(1).map((p, k) => distanceBetween(points[k], p)),
    total = lengths.reduce((t, l) => t + l, 0);
  for (let n = 1; n <= steps; n++) {
    let left = (total * n) / steps,
      k = 0;
    while (k < lengths.length - 1 && left > lengths[k]) left -= lengths[k++];
    const t = lengths[k] ? Math.min(1, left / lengths[k]) : 0;
    stand([0, 1].map(d => (n === steps ? z[d] : points[k][d] + (points[k + 1][d] - points[k][d]) * t)));
    await wait(2);
  }
};
const card = () => {
  const all = adb('shell', 'dumpsys', 'notification', '--noredact'),
    mine = all.split('NotificationRecord(').find(n => n.includes('pkg=com.ibmael.wheretowork')) ?? '';
  const read = key => mine.match(new RegExp(`android\\.${key}=String \\((.*)\\)`))?.[1] ?? '';
  return `${read('title')} | ${read('text')}`;
};
const awake = () => /mWakefulness=(\w+)/.exec(adb('shell', 'dumpsys', 'power'))[1];
const failed = [];
/** Waits for the notification to say something, with the screen as it is. */
const expectCard = async (name, pattern, seconds = 25) => {
  let text = '';
  for (let s = 0; s < seconds; s++) {
    text = card();
    if (pattern.test(text)) break;
    adb('emu', 'geo', 'fix', ...here.map(x => x.toFixed(6)), '600', '12');
    await wait(1);
  }
  const good = pattern.test(text);
  tell(`${good ? 'ok  ' : 'FAIL'} ${name} [${awake()}] ${text}`);
  if (!good) failed.push(name);
};
const picture = name =>
  writeFileSync(`${OUT}/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }));

/** The screens, while positions go on arriving. */
const screens = flow =>
  new Promise((ok, fail) =>
    spawn('maestro', ['test', '--test-output-dir', OUT, `e2e/${flow}.yaml`], { stdio: 'inherit' }).on('exit', code =>
      code ? fail(new Error(`${flow}.yaml failed`)) : ok(),
    ),
  );

stand(HOME);
const beat = setInterval(() => stand(here), 2000);
try {
  await screens('open');
} finally {
  clearInterval(beat);
}
await wait(4);
picture('6-moving');
await expectCard('the first turn, screen on', /م، |انعطف/);

adb('shell', 'input', 'keyevent', '223');
await wait(3);
// a phone that is locked and off the charger, in the sleep that Android starts by itself
adb('shell', 'dumpsys', 'battery', 'unplug');
tell(adb('shell', 'cmd', 'deviceidle', 'force-idle', 'light').trim());

const street = await roads('foot', HOME, walk.path.at(-1));
await go(street.line.points, 12);
await expectCard('at the station', /اركب المترو/);
await go(ride.path, 14);
await expectCard('off the train, and a new walk', /انعطف|م، |امشي/);
picture('7-locked');
adb('shell', 'input', 'keyevent', '224');
await wait(2);
picture('8-lock-screen');
adb('shell', 'input', 'keyevent', '223');
const end = await roads('foot', here, goal);
// up to the last corner that is not yet at the door: nearer than 45 metres is an arrival
await go(end.line.points.slice(0, end.line.points.findLastIndex(p => distanceBetween(p, goal) > 55) + 1), 10);
await expectCard('close to the door', /الشركة|انعطف|م، /);
stand(goal);
for (let s = 0; s < 40 && card() !== ' | '; s++) {
  if (/وصلت \|/.test(card())) tell(`     ${card()}`);
  stand(goal);
  await wait(1);
}
tell(`${card() === ' | ' ? 'ok  ' : 'FAIL'} the notification leaves after arriving: "${card()}"`);
if (card() !== ' | ') failed.push('end');
const services = adb('shell', 'dumpsys', 'activity', 'services', 'com.ibmael.wheretowork');
tell(`${services.includes('LocationForegroundService') ? 'FAIL' : 'ok  '} nothing is left running`);
if (services.includes('LocationForegroundService')) failed.push('left running');

adb('shell', 'cmd', 'deviceidle', 'unforce');
adb('shell', 'dumpsys', 'battery', 'reset');
adb('shell', 'input', 'keyevent', '224');
adb('shell', 'wm', 'dismiss-keyguard');
await wait(4);
picture('9-arrived');
await screens('english');
const broken = adb('logcat', '-d').match(/\[map\] .*|FATAL EXCEPTION.*/g) ?? [];
tell(`${broken.length ? 'FAIL' : 'ok  '} the map and the app never broke ${broken.join(' ')}`);
if (broken.length) failed.push('broken');
writeFileSync(`${OUT}/trip.txt`, log.join('\n') + '\n');
if (failed.length) process.exit(1);
