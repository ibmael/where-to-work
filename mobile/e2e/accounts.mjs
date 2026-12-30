// Signs up, applies and follows up on an emulator, against a server on this machine. No letter is ever sent: the mail app of the
// emulator has no account, and it is only checked that it was given the CV.
import { execFile, execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';

const OUT = 'e2e/out';
mkdirSync(OUT, { recursive: true });
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 5e7 }),
  wait = s => new Promise(ok => setTimeout(ok, s * 1000)),
  picture = name =>
    writeFileSync(`${OUT}/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 })),
  screens = flow =>
    new Promise((ok, fail) =>
      spawn('maestro', ['test', '--test-output-dir', OUT, `e2e/${flow}.yaml`], { stdio: 'inherit' }).on('exit', code =>
        code ? fail(new Error(`${flow}.yaml failed`)) : ok(),
      ),
    );
const failed = [],
  check = (good, name, more = '') => {
    console.log(`${good ? 'ok  ' : 'FAIL'} ${name} ${more}`);
    if (!good) failed.push(name);
  };

const words = `BT /F1 14 Tf 60 760 Td 20 TL ${['Sample Person', 'Frontend Developer', 'tester@example.com', 'Skills', 'Angular, TypeScript, CSS'].map(l => `(${l}) Tj T*`).join(' ')} ET`,
  parts = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${words.length}>>stream\n${words}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
writeFileSync(
  '/tmp/tester-cv.pdf',
  `%PDF-1.4\n${parts.map((p, n) => `${n + 1} 0 obj${p}endobj`).join('\n')}\ntrailer<</Root 1 0 R/Size 6>>\n%%EOF`,
);
adb('push', '/tmp/tester-cv.pdf', '/sdcard/Download/tester-cv.pdf');
adb(
  'shell',
  'am',
  'broadcast',
  '-a',
  'android.intent.action.MEDIA_SCANNER_SCAN_FILE',
  '-d',
  'file:///sdcard/Download/tester-cv.pdf',
);
// the clock is moved later, and only root may do that
adb('root');
adb('wait-for-device');
adb('shell', 'settings', 'put', 'global', 'auto_time', '0');
adb('reverse', 'tcp:4340', 'tcp:4340');

// Gmail without an account leaves its writing page at once, and Android takes the permission back: so it is watched all along
const given = new Set();
let watching = true;
const watch = (async () => {
  const read = promisify(execFile);
  while (watching) {
    const { stdout } = await read('adb', ['shell', 'dumpsys', 'activity', 'permissions'], { maxBuffer: 5e7 }).catch(
      () => ({ stdout: '' }),
    );
    for (const [line] of stdout.matchAll(/[^\n]*com\.ibmael\.wheretowork\.MailComposer[^\n]*/g)) given.add(line.trim());
    await wait(0.15);
  }
})();
await screens('accounts');
await wait(6);
watching = false;
await watch;
picture('10-mail');
const front = adb('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity[^\n]*/)?.[0] ?? '',
  opened = adb('logcat', '-d').match(/START u0 [^\n]*(SEND_MULTIPLE|CHOOSER)[^\n]*/g) ?? [];
console.log([...given, ...opened].join('\n'));
check(!front.includes('com.ibmael'), 'another app is in front for the letter', front);
check(
  [...given].some(g => g.includes('tester-cv.pdf')) || opened.some(o => /SEND_MULTIPLE/.test(o) && /clip=/.test(o)),
  'the mail app was given the CV',
);
/** Back to the app, as from the list of recent apps. */
const comeBack = async () => {
  adb('shell', 'monkey', '-p', 'com.ibmael.wheretowork', '-c', 'android.intent.category.LAUNCHER', '1');
  await wait(3);
};
await comeBack();
await screens('accounts-sent');

/** The same person on the site, with the same email and password. */
const SITE = 'http://localhost:4340',
  site = async (path, method, body, cookie = '') =>
    fetch(`${SITE}/api/${path}`, {
      method,
      headers: { origin: SITE, cookie, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    }),
  SECOND = 'stc-solutions';
const entered = await site('session', 'POST', { email: 'tester@example.com', password: 'secret1' }),
  cookie = entered.headers.get('set-cookie').split(';')[0],
  onSite = async () => (await site('applications', 'GET', undefined, cookie)).json();
let there = await onSite();
check(there.saved.includes('emdha'), 'the company saved on the phone is on the site', there.saved.join());
check(there.applications[0]?.slug === 'emdha', 'the application of the phone is on the site');
await site('saved', 'PATCH', { add: [SECOND] }, cookie);

/** What went wrong inside the app since the last time we looked. */
const broken = [],
  look = () => {
    broken.push(...(adb('logcat', '-d').match(/\[(map|cv|bell)\] .*|FATAL EXCEPTION.*/g) ?? []));
    adb('logcat', '-c');
  };
look();
execFileSync('pkill', ['-USR2', '-f', 'site-local.mjs']);
await wait(2);
await screens('accounts-late');
await wait(5);
const letters = adb('logcat', '-d').match(/START u0 [^\n]*SEND_MULTIPLE[^\n]*clip=/g) ?? [];
check(letters.length > 0, 'the reminder was handed to the mail app with the CV', letters.join(' '));
await comeBack();
await screens('accounts-late-sent');
await screens('accounts-back');
there = await onSite();
const at = Date.parse(there.applications[0].meetsAt);
check(at > Date.now(), 'the time of the interview is on the site', there.applications[0].meetsAt);

// the app is behind the others, and the clock comes to two hours before the interview
adb('shell', 'input', 'keyevent', 'HOME');
await wait(2);
const before = Date.now();
adb('shell', 'cmd', 'alarm', 'set-time', String(at - 2 * 36e5 + 1000));
let notice = '';
for (let k = 0; k < 40 && !notice; k++) {
  await wait(3);
  notice =
    adb('shell', 'dumpsys', 'notification', '--noredact').match(
      /android\.(text|bigText)=[^\n]*فاضل ساعتين[^\n]*/,
    )?.[0] ?? '';
}
check(notice, 'the phone tells about the interview two hours before', notice);
if (notice) {
  adb('shell', 'cmd', 'statusbar', 'expand-notifications');
  await wait(2);
  await screens('accounts-notice');
}
adb('shell', 'cmd', 'alarm', 'set-time', String(Date.now()));
console.log(`the clock is back after ${Math.round((Date.now() - before) / 1000)} s`);
writeFileSync('e2e/accounts-again.yaml', readFileSync('e2e/accounts-again.yaml', 'utf8').replace('SECOND', SECOND));
await screens('accounts-again');
// another company with the address of the first letter: the first press must not open the mail app
look();
writeFileSync('e2e/accounts-repeat.yaml', readFileSync('e2e/accounts-repeat.yaml', 'utf8').replace('SECOND', SECOND));
await screens('accounts-repeat');
check(!/SEND_MULTIPLE|CHOOSER/.test(adb('logcat', '-d')), 'a second letter to one address waits for a second press');
execFileSync('pkill', ['-f', 'site-local.mjs']);
await screens('accounts-away');

// the same opening with its movement, for the eye
for (const k of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'])
  adb('shell', 'settings', 'put', 'global', k, '1');
adb('shell', 'pm', 'clear', 'com.ibmael.wheretowork');
const film = spawn('adb', ['shell', 'screenrecord', '--time-limit', '14', '/sdcard/opening.mp4']);
await wait(1);
adb('shell', 'monkey', '-p', 'com.ibmael.wheretowork', '-c', 'android.intent.category.LAUNCHER', '1');
await new Promise(ok => film.on('exit', ok));
await wait(1);
adb('pull', '/sdcard/opening.mp4', `${OUT}/opening.mp4`);
picture('18-after-opening');

look();
check(!broken.length, 'the app never broke', broken.join(' '));
if (failed.length) process.exit(1);
