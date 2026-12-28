/* Signing up and in. An account needs the visitor's CV, and it says before anything else that the email must be the one on it. */
import { T } from './lang.js';
import * as mine from './mine.js';
import { linesOf, holds } from './cv-letter.js';
import { leaveToProve, proved } from './send.js';
import { $, esc, i } from './dom.js';
import { sound } from './sound.js';

const { play } = sound;

export const WHY = {
  'no-cv': T('ارفع الـCV بتاعك الأول'),
  'not-pdf': T('الملف لازم يكون PDF'),
  'big-cv': T('الملف أكبر من 3 ميجا. صغّره وجرّب تاني.'),
  'bad-email': T('الإيميل ده مش مكتوب صح'),
  'bad-password': T('كلمة السر أقصر من 6'),
  taken: T('الإيميل ده ليه حساب. اختار «عندي حساب» وادخل بيه.'),
  wrong: T('الإيميل أو كلمة السر غلط'),
  'too-many': T('محاولات كتير. استنى ربع ساعة وجرّب تاني.'),
  unproven: T('Google ما أكّدتش الإيميل ده. اختار نفس الإيميل، وجرّب تاني.'),
  'no-account': T('مفيش حساب بالإيميل ده.'),
  'wrong-current': T('كلمة السر الحالية غلط'),
};
const DOWN = T('الحسابات مش بترد دلوقتي. جرّب كمان شوية.'),
  OTHER = /@(outlook|hotmail|live|msn|yahoo|ymail|icloud|me|aol|proton|protonmail)\./i;

/** `entered` runs once the visitor is in; `reason` names the company they were recording, if any. */
export const gate = ({ entered, reason }) => {
  let fresh = true,
    email = '',
    cv = null,
    sure = '';
  /** '' is signing up or in; otherwise 'forgot', 'new' after Google confirmed the address, or 'change' for someone who is signed in. */
  const proof = proved();
  let step = !proof ? '' : proof.token ? 'new' : 'forgot';
  if (proof) email = proof.email;
  const size = f =>
    f.size < 1e6
      ? T('{0} كيلوبايت', Math.max(1, Math.round(f.size / 1024)))
      : T('{0} ميجا', (f.size / 1048576).toFixed(1));
  const field = () =>
    `<div class="pick" data-has="${!!cv}">${i(cv ? 'Check' : 'Paperclip')}<span>${cv ? `<b><bdi>${esc(cv.name)}</bdi></b><small>${T('{0}، {1}', size(cv), T('اضغط عشان تغيّره'))}</small>` : `<b>${T('ارفع الـCV بتاعك')}</b><small>${T('PDF لحد 3 ميجا. ده اللي هتقدّم بيه.')}</small>`}</span>
      <input type="file" name="cv" accept="application/pdf,.pdf" aria-label="${T('ارفع الـCV بتاعك')}" aria-describedby="gate-say"></div>`;
  /** A new choice replaces the old one; closing the file window without choosing keeps it. */
  const watch = (form, say) => {
    const on = () => {
      form.cv.onchange = async () => {
        const f = form.cv.files[0];
        if (!f) return;
        const no = await mine.wrong(f);
        if (no) {
          say(WHY[no], form.cv);
          play('no');
          form.cv.value = '';
          return;
        }
        cv = f;
        $('.pick', form).outerHTML = field();
        say('');
        on();
        form.cv.focus();
      };
      const box = $('.pick', form);
      box.ondragenter = box.ondragover = () => (box.dataset.over = '');
      box.ondragleave = box.ondrop = () => delete box.dataset.over;
    };
    on();
  };
  const teller = form => (text, field) => {
    $('.say', form).textContent = text;
    form.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    }
  };
  /** For an account that was opened before a CV was asked for. */
  const missing = el => {
    el.innerHTML = `<form class="gate" novalidate>
      <h1>${T('ناقص الـCV بتاعك')}</h1>
      <p class="why">${T('ارفعه مرة واحدة، وهتقدّم بيه من صفحة أي شركة.')}</p>${field()}<p class="say" id="gate-say" role="alert"></p>
      <button class="go">${T('احفظ الـCV')}</button>
      <button type="button" class="plain" data-me="leave">${T('اخرج')}</button></form>`;
    const form = $('form', el),
      say = teller(form);
    watch(form, say);
    form.onsubmit = async e => {
      e.preventDefault();
      if (!cv) return say(WHY['no-cv'], form.cv);
      const go = $('.go', form);
      say('');
      go.disabled = true;
      go.textContent = T('بنرفع الـCV…');
      const no = await mine.putCv(cv);
      if (!no) {
        play('sent');
        cv = null;
        return entered();
      }
      go.disabled = false;
      go.textContent = T('احفظ الـCV');
      play('no');
      say(WHY[no] ?? T('الحسابات مش بترد دلوقتي. جرّب كمان شوية.'));
    };
  };
  const secret = (name, label, auto, note = '') =>
    `<label>${label}<input name="${name}" type="password" required maxlength="200" dir="ltr" autocomplete="${auto}" aria-describedby="gate-say">${note && `<small>${note}</small>`}</label>`;
  const SIX = T('أي 6 حروف أو أرقام تفتكرهم'),
    show = `<label class="tick"><input type="checkbox" name="show">${T('ورّيني كلمة السر')}</label>`;
  const leave = el => {
    step = '';
    fresh = false;
    play('back');
    mine.account.email ? entered() : draw(el);
  };
  /** The steps for a password that was forgotten or is being changed. */
  const pass = el => {
    const failed = proof && !proof.token && step === 'forgot',
      said = email && `<bdi dir="ltr"><b>${esc(email)}</b></bdi>`;
    el.innerHTML = `<form class="gate" novalidate>${
      step === 'forgot'
        ? `<h1>${T('نسيت كلمة السر؟')}</h1>
            <p class="why">${T('Google هتأكد إن الإيميل ده بتاعك، وبعدها تكتب كلمة سر جديدة. الـCV وتقديماتك هيفضلوا زي ما هم.')}</p>
            <label>${T('إيميل حسابك هنا')}<input name="email" type="email" required maxlength="254" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="name@gmail.com" aria-describedby="gate-say" value="${esc(email)}"></label>`
        : `<h1>${step === 'new' ? T('اكتب كلمة سر جديدة') : T('غيّر كلمة السر')}</h1>
            <p class="why">${T('للحساب {0}', said)}</p>
            <input name="username" autocomplete="username" value="${esc(email)}" hidden>${step === 'change' ? secret('current', T('كلمة السر الحالية'), 'current-password') : ''}${secret('password', T('كلمة السر الجديدة'), 'new-password', SIX)}${show}`
    }
      <p class="say" id="gate-say" role="alert">${failed ? T('Google ما أكّدتش الإيميل ده. اختار نفس الإيميل، وجرّب تاني.') : ''}</p>
        <button class="go">${step === 'forgot' ? T('أكّد بحساب Google') : T('احفظ كلمة السر')}</button>${step === 'change' ? `<button type="button" class="plain" data-step="forgot">${T('مش فاكر الحالية؟')}</button>` : ''}<button type="button" class="plain" data-step="">${T('رجوع')}</button>
      <p class="fine">${step === 'forgot' ? T('بتشتغل مع Gmail وإيميلات الشغل اللي على Google. بنستخدمها عشان نتأكد من إيميلك بس.') : T('أي جهاز تاني داخل بحسابك هيخرج.')}</p></form>`;
    const form = $('form', el),
      say = teller(form),
      go = $('.go', form),
      label = go.textContent;
    form.onclick = e => {
      const b = e.target.closest('[data-step]');
      if (!b) return;
      if (!b.dataset.step) return leave(el);
      step = b.dataset.step;
      play('tab');
      pass(el);
    };
    if (form.show)
      form.show.onchange = () =>
        [form.current, form.password].forEach(x => x && (x.type = form.show.checked ? 'text' : 'password'));
    form.onsubmit = async e => {
      e.preventDefault();
      if (go.disabled) return;
      if (step === 'forgot') {
        email = form.email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return say(WHY['bad-email'], form.email);
        if (OTHER.test(email)) {
          play('no');
          return say(
            T('الإيميل ده مش على Google، فمش هنقدر نتأكد إنه بتاعك. استرجاع كلمة السر شغّال مع Gmail بس دلوقتي.'),
            form.email,
          );
        }
        go.disabled = true;
        go.textContent = T('بنفتح Google…');
        return leaveToProve(email);
      }
      if (form.current && !form.current.value) return say(T('اكتب كلمة السر الحالية'), form.current);
      if (form.password.value.length < 6) return say(WHY['bad-password'], form.password);
      say('');
      go.disabled = true;
      go.textContent = T('لحظة…');
      const no =
        step === 'new'
          ? await mine.reset(proof.token, email, form.password.value)
          : await mine.newPassword(form.current.value, form.password.value);
      if (no) {
        play('no');
        go.disabled = false;
        go.textContent = label;
        if (no === 'unproven' || no === 'no-account') {
          step = 'forgot';
          pass(el);
          return teller($('form', el))(WHY[no]);
        }
        return say(WHY[no] ?? DOWN, { 'wrong-current': form.current, 'bad-password': form.password }[no]);
      }
      play('sent');
      form.innerHTML = `<h1 tabindex="-1">${T('كلمة السر اتغيّرت')}</h1>
        <p class="why" role="status">${T('ادخل بيها المرة الجاية. الأجهزة التانية خرجت من حسابك.')}</p>
        <button type="button" class="go" data-step="">${T('افتح الداشبورد')}</button>`;
      form.onclick = e => {
        if (!e.target.closest('[data-step]')) return;
        step = '';
        email = '';
        entered();
      };
      $('h1', form).focus();
    };
  };
  const draw = el => {
    if (step) return pass(el);
    const why = reason();
    el.innerHTML = `<form class="gate" novalidate>
      <h1>${fresh ? T('اعمل حسابك') : T('تسجيل الدخول')}</h1>${why ? `<p class="why">${T('عشان تقدّم على {0}', `<b><bdi>${esc(why)}</bdi></b>`)}</p>` : ''}
      <div class="langs">
      <button type="button" data-fresh="1" aria-pressed="${fresh}">${T('حساب جديد')}</button>
        <button type="button" data-fresh="" aria-pressed="${!fresh}">${T('عندي حساب')}</button></div>
      <div class="notice" id="gate-notice">${i('Mail')}<p><b>${fresh ? T('استخدم الإيميل اللي بتقدّم بيه على الشغل') : T('ادخل بالإيميل اللي بتقدّم بيه على الشغل')}</b>${T('لازم يكون نفس الإيميل المكتوب في الـCV، لأن الشركات هترد عليه، وهو اللي هيظهر في الداشبورد.')}</p></div>
      <label>${T('إيميل التقديم')}<input name="email" type="email" required maxlength="254" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="name@example.com" aria-describedby="gate-notice gate-say" value="${esc(email)}"></label>
      ${fresh ? field() : ''}
      <label>${T('كلمة السر')}<input name="password" type="password" required minlength="6" maxlength="200" dir="ltr" autocomplete="${fresh ? 'new-password' : 'current-password'}" aria-describedby="gate-say">${fresh ? `<small>${T('أي 6 حروف أو أرقام تفتكرهم')}</small>` : ''}</label>
      <label class="tick"><input type="checkbox" name="show">${T('ورّيني كلمة السر')}</label>
      ${
        fresh
          ? `<label class="tick">
          <input type="checkbox" name="same" required aria-describedby="gate-say">${T('أيوه، ده الإيميل المكتوب في الـCV بتاعي')}</label>`
          : ''
      }
      <p class="say" id="gate-say" role="alert"></p>
        <button class="go">${fresh ? T('اعمل الحساب') : T('ادخل')}</button>${fresh ? '' : `<button type="button" class="plain" data-forgot>${T('نسيت كلمة السر؟')}</button>`}
      <p class="fine">${fresh ? T('بنحفظ إيميلك والـCV والشركات اللي سجّلتها بس. الـCV بيظهر لك إنت بس في الموقع، وتقدر تمسح الحساب وكل اللي فيه في أي وقت.') : ''} <a href="privacy.html" target="_blank" rel="noopener">${T('الخصوصية')}</a></p></form>`;
    const form = $('form', el),
      say = teller(form);
    if (fresh) watch(form, say);
    form.onclick = e => {
      if (e.target.closest('[data-forgot]')) {
        email = form.email.value.trim();
        step = 'forgot';
        play('tab');
        pass(el);
        return $('[name=email]', el).focus();
      }
      const b = e.target.closest('[data-fresh]');
      if (!b) return;
      fresh = !!b.dataset.fresh;
      email = form.email.value;
      play('tab');
      draw(el);
      $(`[data-fresh="${b.dataset.fresh}"]`, el).focus();
    };
    form.show.onchange = () => (form.password.type = form.show.checked ? 'text' : 'password');
    form.onsubmit = async e => {
      e.preventDefault();
      email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return say(WHY['bad-email'], form.email);
      if (fresh && !cv) return say(WHY['no-cv'], form.cv);
      if (form.password.value.length < 6) return say(WHY['bad-password'], form.password);
      if (fresh && !form.same.checked) return say(T('أكّد الأول إن ده الإيميل المكتوب في الـCV'), form.same);
      const go = $('.go', form);
      say('');
      go.disabled = true;
      // An address that is not in the CV is asked about once; pressing again means it is right.
      if (fresh && sure !== email) {
        go.textContent = T('بنراجع الـCV…');
        const lines = await linesOf(cv).catch(() => null);
        if (lines && holds(lines, email) === false) {
          sure = email;
          go.disabled = false;
          go.textContent = T('الإيميل صح، اعمل الحساب');
          play('no');
          return say(T('الإيميل ده مش مكتوب في الـCV اللي رفعته. راجعه، ولو متأكد اضغط تاني.'), form.email);
        }
      }
      go.textContent = fresh ? T('بنرفع الـCV…') : T('لحظة…');
      const why = await mine.enter(fresh, email, form.password.value, cv);
      if (!why) {
        play('sent');
        email = '';
        cv = null;
        return entered();
      }
      go.disabled = false;
      go.textContent = fresh ? T('اعمل الحساب') : T('ادخل');
      play('no');
      say(
        WHY[why] ?? T('الحسابات مش بترد دلوقتي. جرّب كمان شوية.'),
        {
          'bad-password': form.password,
          wrong: form.password,
          taken: form.email,
          'bad-email': form.email,
          'no-cv': form.cv,
          'not-pdf': form.cv,
          'big-cv': form.cv,
        }[why],
      );
    };
  };
  return {
    draw,
    missing,
    get busy() {
      return !!step;
    },
    change: () => {
      step = 'change';
      email = mine.account.email;
    },
  };
};
