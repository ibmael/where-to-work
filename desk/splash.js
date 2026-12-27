/* The opening titles. The press on "Action" also lets the browser play sound, so the opening itself is heard. */
import { T, LANG } from './lang.js';
import { sound } from './sound.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** After a change of language the page returns to where it was, without the titles. */
const skip = !!sessionStorage.getItem('wtw-back'), el = document.createElement('div'); let open = () => {};
export const started = new Promise(done => (open = done));
if (skip) open(false); else {
  el.className = 'splash'; el.innerHTML = `<div class="reel"><p>${T('شركات الرياض تقدّم')}</p><p>${T('الغندور… إبراهيم الغندور')}</p><h1>${T('رحلة البحث عن شغل')}</h1><div class="slate"><i></i><button disabled><span>${T('بنجهّز المشهد…')}</span></button></div><small></small>${sound.on ? '' : `<button class="unmute">${T('الصوت مقفول. شغّله')}</button>`}</div>`; document.body.append(el);
  const muted = el.querySelector('.unmute'); if (muted) muted.onclick = () => { sound.on = true; sound.wake(); sound.play('sent'); muted.remove(); };
}
const button = el.querySelector('.slate button');
export const ready = lines => { if (skip) return; button.disabled = false; button.firstChild.textContent = T('أكشن!'); el.querySelector('small').textContent = lines; el.classList.add('ready'); button.focus({ preventScroll: true });
  button.onclick = async () => { button.onclick = null; sound.wake(); sound.play('action'); el.classList.add('clap'); if (!calm) await new Promise(r => setTimeout(r, 1000)); open(true); el.classList.add('iris'); setTimeout(() => el.remove(), calm ? 0 : 1300); }; };
export const failed = () => { if (skip) return; button.firstChild.textContent = T('الصفحة ما حمّلتش. اعمل تحديث'); };
