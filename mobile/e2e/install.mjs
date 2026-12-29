// Puts the new app over each version that people already have, the way their phones do it, and leaves the new one installed.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const NEW = 'android/app/build/outputs/apk/release/app-release.apk',
  APP = 'com.ibmael.wheretowork';
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8' }).trim();
const version = () =>
  adb('shell', 'dumpsys', 'package', APP)
    .match(/versionCode=\d+|versionName=\S+/g)
    ?.join(' ');
const install = file => {
  adb('push', file, '/data/local/tmp/app.apk');
  const said = adb('shell', 'pm', 'install', '-r', '/data/local/tmp/app.apk');
  if (!said.includes('Success')) throw new Error(said);
};

for (const old of ['0.1.0', '0.2.0']) {
  const file = `/tmp/old-${old}.apk`,
    answer = await fetch(
      `https://github.com/ibmael/where-to-work/releases/download/android-v${old}/WhereToWork-${old}.apk`,
    );
  if (!answer.ok) throw new Error(`${old}: ${answer.status}`);
  writeFileSync(file, Buffer.from(await answer.arrayBuffer()));
  install(file);
  const before = version();
  install(NEW);
  console.log(`ok   over ${before}: ${version()}`);
  adb('uninstall', APP);
}
install(NEW);
console.log(`ok   on an empty phone: ${version()}`);
