/* Signing up and in. It says before anything else that the email must be the one on the visitor's CV. */
import { T } from './lang.js';
import * as mine from './mine.js';

const WHY = { 'bad-email': T('الإيميل ده مش مكتوب صح'), 'bad-password': T('كلمة السر لازم تكون 8 حروف أو أكتر'), taken: T('الإيميل ده ليه حساب. اختار «عندي حساب» وادخل بيه.'), wrong: T('الإيميل أو كلمة السر غلط'), 'too-many': T('محاولات كتير. استنى ربع ساعة وجرّب تاني.') };

/** `entered` runs once the visitor is in; `reason` names the company they were recording, if any. */
export const gate = ({ $, i, esc, play, entered, reason }) => {
  let fresh = true, email = '';
  const draw = el => { const why = reason();
    el.innerHTML = `<form class="gate" novalidate><h1>${fresh ? T('اعمل حسابك') : T('تسجيل الدخول')}</h1>${why ? `<p class="why">${T('عشان نسجّل تقديمك على {0}', `<b><bdi>${esc(why)}</bdi></b>`)}</p>` : ''}
      <div class="langs"><button type="button" data-fresh="1" aria-pressed="${fresh}">${T('حساب جديد')}</button><button type="button" data-fresh="" aria-pressed="${!fresh}">${T('عندي حساب')}</button></div>
      <div class="notice" id="gate-notice">${i('Mail')}<p><b>${fresh ? T('استخدم الإيميل اللي بتقدّم بيه على الشغل') : T('ادخل بالإيميل اللي بتقدّم بيه على الشغل')}</b>${T('لازم يكون نفس الإيميل المكتوب في الـCV، لأن الشركات هترد عليه، وهو اللي هيظهر في الداشبورد.')}</p></div>
      <label>${T('إيميل التقديم')}<input name="email" type="email" required maxlength="254" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="name@example.com" aria-describedby="gate-notice gate-say" value="${esc(email)}"></label>
      <label>${T('كلمة السر')}<input name="password" type="password" required minlength="8" maxlength="200" dir="ltr" autocomplete="${fresh ? 'new-password' : 'current-password'}" aria-describedby="gate-say">${fresh ? `<small>${T('8 حروف أو أكتر')}</small>` : ''}</label>
      <label class="tick"><input type="checkbox" name="show">${T('ورّيني كلمة السر')}</label>
      ${fresh ? `<label class="tick"><input type="checkbox" name="same" required aria-describedby="gate-say">${T('أيوه، ده الإيميل المكتوب في الـCV بتاعي')}</label>` : ''}
      <p class="say" id="gate-say" role="alert"></p><button class="go">${fresh ? T('اعمل الحساب') : T('ادخل')}</button>
      <p class="fine">${fresh ? T('بنحفظ إيميلك والشركات اللي سجّلتها بس، وتقدر تمسح الحساب في أي وقت. مفيش استرجاع لكلمة السر لسه، فاحفظها.') : T('مفيش استرجاع لكلمة السر لسه.')}</p></form>`;
    const form = $('form', el), say = (text, field) => { $('.say', form).textContent = text; form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); } };
    form.onclick = e => { const b = e.target.closest('[data-fresh]'); if (!b) return; fresh = !!b.dataset.fresh; email = form.email.value; play('tab'); draw(el); $(`[data-fresh="${b.dataset.fresh}"]`, el).focus(); };
    form.show.onchange = () => (form.password.type = form.show.checked ? 'text' : 'password');
    form.onsubmit = async e => { e.preventDefault(); email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return say(WHY['bad-email'], form.email);
      if (form.password.value.length < 8) return say(WHY['bad-password'], form.password);
      if (fresh && !form.same.checked) return say(T('أكّد الأول إن ده الإيميل المكتوب في الـCV'), form.same);
      const go = $('.go', form); say(''); go.disabled = true; go.textContent = T('لحظة…');
      const why = await mine.enter(fresh, email, form.password.value); if (!why) { play('sent'); email = ''; return entered(); }
      go.disabled = false; go.textContent = fresh ? T('اعمل الحساب') : T('ادخل'); play('no'); say(WHY[why] ?? T('الحسابات مش بترد دلوقتي. جرّب كمان شوية.'), { 'bad-password': form.password, wrong: form.password, taken: form.email, 'bad-email': form.email }[why]); }; };
  return draw;
};
