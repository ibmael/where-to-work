/* Signing up and in. An account needs the visitor's CV, and it says before anything else that the email must be the one on it. */
import { T } from './lang.js';
import * as mine from './mine.js';
import { linesOf, holds } from './cv-letter.js';

export const WHY = { 'no-cv': T('ارفع الـCV بتاعك الأول'), 'not-pdf': T('الملف لازم يكون PDF'), 'big-cv': T('الملف أكبر من 3 ميجا. صغّره وجرّب تاني.'), 'bad-email': T('الإيميل ده مش مكتوب صح'), 'bad-password': T('كلمة السر أقصر من 6'), taken: T('الإيميل ده ليه حساب. اختار «عندي حساب» وادخل بيه.'), wrong: T('الإيميل أو كلمة السر غلط'), 'too-many': T('محاولات كتير. استنى ربع ساعة وجرّب تاني.') };

/** `entered` runs once the visitor is in; `reason` names the company they were recording, if any. */
export const gate = ({ $, i, esc, play, entered, reason }) => {
  let fresh = true, email = '', cv = null, sure = '';
  const size = f => (f.size < 1e6 ? T('{0} كيلوبايت', Math.max(1, Math.round(f.size / 1024))) : T('{0} ميجا', (f.size / 1048576).toFixed(1)));
  const field = () => `<div class="pick" data-has="${!!cv}">${i(cv ? 'Check' : 'Paperclip')}<span>${cv ? `<b><bdi>${esc(cv.name)}</bdi></b><small>${T('{0}، {1}', size(cv), T('اضغط عشان تغيّره'))}</small>` : `<b>${T('ارفع الـCV بتاعك')}</b><small>${T('PDF لحد 3 ميجا. ده اللي هتقدّم بيه.')}</small>`}</span><input type="file" name="cv" accept="application/pdf,.pdf" aria-label="${T('ارفع الـCV بتاعك')}" aria-describedby="gate-say"></div>`;
  /** A new choice replaces the old one; closing the file window without choosing keeps it. */
  const watch = (form, say) => { const on = () => { form.cv.onchange = async () => { const f = form.cv.files[0]; if (!f) return; const no = await mine.wrong(f); if (no) { say(WHY[no], form.cv); play('no'); form.cv.value = ''; return; } cv = f; $('.pick', form).outerHTML = field(); say(''); on(); form.cv.focus(); }; const box = $('.pick', form); box.ondragenter = box.ondragover = () => (box.dataset.over = ''); box.ondragleave = box.ondrop = () => delete box.dataset.over; }; on(); };
  const teller = form => (text, field) => { $('.say', form).textContent = text; form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); } };
  /** For an account that was opened before a CV was asked for. */
  const missing = el => { el.innerHTML = `<form class="gate" novalidate><h1>${T('ناقص الـCV بتاعك')}</h1><p class="why">${T('ارفعه مرة واحدة، وهتقدّم بيه من صفحة أي شركة.')}</p>${field()}<p class="say" id="gate-say" role="alert"></p><button class="go">${T('احفظ الـCV')}</button><button type="button" class="plain" data-me="leave">${T('اخرج')}</button></form>`;
    const form = $('form', el), say = teller(form); watch(form, say);
    form.onsubmit = async e => { e.preventDefault(); if (!cv) return say(WHY['no-cv'], form.cv); const go = $('.go', form); say(''); go.disabled = true; go.textContent = T('بنرفع الـCV…'); const no = await mine.putCv(cv); if (!no) { play('sent'); cv = null; return entered(); } go.disabled = false; go.textContent = T('احفظ الـCV'); play('no'); say(WHY[no] ?? T('الحسابات مش بترد دلوقتي. جرّب كمان شوية.')); }; };
  const draw = el => { const why = reason();
    el.innerHTML = `<form class="gate" novalidate><h1>${fresh ? T('اعمل حسابك') : T('تسجيل الدخول')}</h1>${why ? `<p class="why">${T('عشان تقدّم على {0}', `<b><bdi>${esc(why)}</bdi></b>`)}</p>` : ''}
      <div class="langs"><button type="button" data-fresh="1" aria-pressed="${fresh}">${T('حساب جديد')}</button><button type="button" data-fresh="" aria-pressed="${!fresh}">${T('عندي حساب')}</button></div>
      <div class="notice" id="gate-notice">${i('Mail')}<p><b>${fresh ? T('استخدم الإيميل اللي بتقدّم بيه على الشغل') : T('ادخل بالإيميل اللي بتقدّم بيه على الشغل')}</b>${T('لازم يكون نفس الإيميل المكتوب في الـCV، لأن الشركات هترد عليه، وهو اللي هيظهر في الداشبورد.')}</p></div>
      <label>${T('إيميل التقديم')}<input name="email" type="email" required maxlength="254" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="name@example.com" aria-describedby="gate-notice gate-say" value="${esc(email)}"></label>
      ${fresh ? field() : ''}
      <label>${T('كلمة السر')}<input name="password" type="password" required minlength="6" maxlength="200" dir="ltr" autocomplete="${fresh ? 'new-password' : 'current-password'}" aria-describedby="gate-say">${fresh ? `<small>${T('أي 6 حروف أو أرقام تفتكرهم')}</small>` : ''}</label>
      <label class="tick"><input type="checkbox" name="show">${T('ورّيني كلمة السر')}</label>
      ${fresh ? `<label class="tick"><input type="checkbox" name="same" required aria-describedby="gate-say">${T('أيوه، ده الإيميل المكتوب في الـCV بتاعي')}</label>` : ''}
      <p class="say" id="gate-say" role="alert"></p><button class="go">${fresh ? T('اعمل الحساب') : T('ادخل')}</button>
      <p class="fine">${fresh ? T('بنحفظ إيميلك والـCV والشركات اللي سجّلتها بس. الـCV بيظهر لك إنت بس في الموقع، وتقدر تمسح الحساب وكل اللي فيه في أي وقت. مفيش استرجاع لكلمة السر لسه، فاحفظها.') : T('مفيش استرجاع لكلمة السر لسه.')} <a href="privacy.html" target="_blank" rel="noopener">${T('الخصوصية')}</a></p></form>`;
    const form = $('form', el), say = teller(form); if (fresh) watch(form, say);
    form.onclick = e => { const b = e.target.closest('[data-fresh]'); if (!b) return; fresh = !!b.dataset.fresh; email = form.email.value; play('tab'); draw(el); $(`[data-fresh="${b.dataset.fresh}"]`, el).focus(); };
    form.show.onchange = () => (form.password.type = form.show.checked ? 'text' : 'password');
    form.onsubmit = async e => { e.preventDefault(); email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return say(WHY['bad-email'], form.email);
      if (fresh && !cv) return say(WHY['no-cv'], form.cv);
      if (form.password.value.length < 6) return say(WHY['bad-password'], form.password);
      if (fresh && !form.same.checked) return say(T('أكّد الأول إن ده الإيميل المكتوب في الـCV'), form.same);
      const go = $('.go', form); say(''); go.disabled = true;
      // An address that is not in the CV is asked about once; pressing again means it is right.
      if (fresh && sure !== email) { go.textContent = T('بنراجع الـCV…'); const lines = await linesOf(cv).catch(() => null); if (lines && holds(lines, email) === false) { sure = email; go.disabled = false; go.textContent = T('الإيميل صح، اعمل الحساب'); play('no'); return say(T('الإيميل ده مش مكتوب في الـCV اللي رفعته. راجعه، ولو متأكد اضغط تاني.'), form.email); } }
      go.textContent = fresh ? T('بنرفع الـCV…') : T('لحظة…');
      const why = await mine.enter(fresh, email, form.password.value, cv); if (!why) { play('sent'); email = ''; cv = null; return entered(); }
      go.disabled = false; go.textContent = fresh ? T('اعمل الحساب') : T('ادخل'); play('no'); say(WHY[why] ?? T('الحسابات مش بترد دلوقتي. جرّب كمان شوية.'), { 'bad-password': form.password, wrong: form.password, taken: form.email, 'bad-email': form.email, 'no-cv': form.cv, 'not-pdf': form.cv, 'big-cv': form.cv }[why]); }; };
  return { draw, missing };
};
