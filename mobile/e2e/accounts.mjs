// Signs up, applies and follows up on an emulator, against a server on this machine. No letter is ever sent: the mail app of the
// emulator has no account, and it is only checked that it was given the CV.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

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
adb('reverse', 'tcp:4340', 'tcp:4340');

await screens('accounts');
await wait(6);
picture('10-mail');
const front = adb('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity[^\n]*/)?.[0] ?? '',
  given = adb('shell', 'dumpsys', 'activity', 'permissions').match(/content:\/\/com\.ibmael\.wheretowork\S*/g) ?? [];
check(!front.includes('com.ibmael'), 'another app is in front for the letter', front);
check(
  given.some(g => g.includes('tester-cv.pdf')),
  'the mail app may read the CV',
  given.join(' '),
);
for (
  let n = 0;
  n < 5 && !/ResumedActivity[^\n]*com\.ibmael/.test(adb('shell', 'dumpsys', 'activity', 'activities'));
  n++
) {
  adb('shell', 'input', 'keyevent', 'BACK');
  await wait(2);
}
await screens('accounts-back');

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

const broken = adb('logcat', '-d').match(/\[(map|cv)\] .*|FATAL EXCEPTION.*/g) ?? [];
check(!broken.length, 'the app never broke', broken.join(' '));
if (failed.length) process.exit(1);
