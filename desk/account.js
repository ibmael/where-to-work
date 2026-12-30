/* Signing up and in. An account needs the visitor's CV, and it says before anything else that the email must be the one on it. */
import { T } from './lang.js';
import * as mine from './mine.js';
import { holds } from './cv-letter.js';
import { linesOf } from './cv-text.js';
import { notGoogle, reasonsIn } from './account-words.js';
import { direct, leaveToProve, proved } from './send.js';
import { $, esc, i } from './dom.js';
import { sound } from './sound.js';
import { sure } from './confirm.js';

const { play } = sound;

/** What a page of someone's work looks like. The server looks closer. */
const PAGE = /^(https?:\/\/)?[^\s/@:]+\.[^\s/@.:]{2,}([/?#]\S*)?$/i;
export const WHY = reasonsIn(T);
const DOWN = WHY.down;

/** The phone app sends someone who forgot their password here, because Google confirms addresses to the site only. */
export const forgotten = new URLSearchParams(location.search).has('forgot');

/** `entered` runs once the visitor is in; `reason` names the company they were recording, if any. */
export const gate = ({ entered, reason }) => {
  let fresh = true,
    email = '',
    cv = null,
    /** The address that is not in the CV, after the visitor said that it is right. */
    right = '',
    /** The visitor's own page: null while they have not said whether they have one. */
    folio = null;
  /** '' is signing up or in; otherwise 'forgot', 'new' after Google confirmed the address; 'change' and 'folio' are for someone who is signed in. */
  let proof = proved(),
    /** What Google said about a new address, until it is used. */
    word = proof?.why === 'verify' ? proof : null;
  if (word) proof = null;
  let step = proof?.token ? 'new' : proof || forgotten ? 'forgot' : '';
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
      say(WHY[no] ?? DOWN);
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
        if (notGoogle(email)) {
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
  /** When another code may be asked for. */
  let next = 0,
    clock;
  /** A new account waits here until its address is shown to belong to whoever opened it. */
  const confirm = (el, told = '') => {
    const to = mine.account.proving,
      sent = mine.account.coded;
    if (sent) next = Date.now() + 60e3;
    mine.account.coded = undefined;
    el.innerHTML = `<form class="gate" novalidate>
      <h1>${T('أكّد إيميلك')}</h1>
      <p class="why">${sent === undefined ? T('الحساب {0} مستني الكود اللي وصله بالإيميل.', `<b><bdi dir="ltr">${esc(to)}</bdi></b>`) : sent ? T('بعتنا كود من 6 أرقام لـ {0}. هيوصل خلال دقيقة.', `<b><bdi dir="ltr">${esc(to)}</bdi></b>`) : T('الحساب {0} اتعمل، بس الكود ما اتبعتش.', `<b><bdi dir="ltr">${esc(to)}</bdi></b>`)}</p>
      <label>${T('الكود')}<input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr" required aria-describedby="gate-say"><small>${T('مش لاقيه؟ بص في Spam.')}</small></label>
      <p class="say" id="gate-say" role="alert">${told}</p>
      <button class="go">${T('أكّد')}</button>
      <button type="button" class="plain" data-do="again"></button>${direct(to) ? `<button type="button" class="plain" data-do="google">${T('أكّد بحساب Google بدل الكود')}</button>` : ''}
      <button type="button" class="plain" data-do="other">${T('الإيميل غلط؟ غيّره')}</button>
      <button type="button" class="plain" data-me="leave">${T('اخرج')}</button></form>`;
    const form = $('form', el),
      say = teller(form),
      go = $('.go', form),
      again = $('[data-do=again]', form);
    const tick = () => {
      if (!form.isConnected) return clearInterval(clock);
      const s = Math.ceil((next - Date.now()) / 1000);
      again.disabled = s > 0;
      again.textContent = s > 0 ? T('كود تاني بعد {0} ثانية', s) : T('ابعت كود تاني');
      if (s <= 0) clearInterval(clock);
    };
    const wait = () => {
      clearInterval(clock);
      clock = setInterval(tick, 1000);
      tick();
    };
    wait();
    let busy = false;
    const check = async body => {
      if (busy) return;
      busy = go.disabled = true;
      go.textContent = T('لحظة…');
      say('');
      const no = await mine.prove(body);
      busy = go.disabled = false;
      if (!no) {
        play('sent');
        email = '';
        cv = folio = null;
        return entered();
      }
      go.textContent = T('أكّد');
      play('no');
      say(WHY[no] ?? DOWN, form.code);
      form.code.select();
    };
    form.code.oninput = () => {
      // digits from an Arabic keyboard are the same code
      form.code.value = form.code.value.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/\D/g, '');
      if (form.code.value.length === 6) check({ code: form.code.value });
    };
    form.onsubmit = e => {
      e.preventDefault();
      form.code.value.length === 6 ? check({ code: form.code.value }) : say(T('الكود 6 أرقام'), form.code);
    };
    form.onclick = async e => {
      const b = e.target.closest('[data-do]');
      if (!b || busy) return;
      const how = b.dataset.do;
      if (how === 'google') {
        b.disabled = true;
        b.textContent = T('بنفتح Google…');
        return leaveToProve(to, 'verify');
      }
      b.disabled = true;
      if (how === 'again') {
        b.textContent = T('بنبعت…');
        const no = await mine.askCode();
        play(no ? 'no' : 'sent');
        if (!no) next = Date.now() + 60e3;
        wait();
        say(no ? (WHY[no] ?? DOWN) : '');
        if (!no) {
          $('.why', form).innerHTML = T(
            'بعتنا كود جديد لـ {0}. الكود اللي قبله ما بقاش شغّال.',
            `<b><bdi dir="ltr">${esc(to)}</bdi></b>`,
          );
          form.code.value = '';
          form.code.focus();
        }
        return;
      }
      // the address was wrong, so the account of it goes, and the form comes back as it was filled in
      if (!(await mine.erase())) {
        b.disabled = false;
        play('no');
        return say(DOWN);
      }
      mine.account.proving = '';
      fresh = true;
      email = to;
      play('back');
      draw(el);
      $('[name=email]', el).select();
    };
    if (word) {
      const { token, email: whose } = word;
      word = null;
      if (token && whose === to) return void check({ token });
      play('no');
      say(WHY.unproven);
    }
  };
  /** The visitor's own page, which their letters lead to. */
  const page = el => {
    const has = mine.account.portfolio;
    el.innerHTML = `<form class="gate" novalidate>
      <h1>${has ? T('البورتفوليو بتاعك') : T('ضيف البورتفوليو بتاعك')}</h1>
      <p class="why">${T('اللينك ده بيتضاف في كل رسالة جديدة تبعتها لشركة.')}</p>
      <label>${T('لينك البورتفوليو')}<input name="portfolio" type="text" inputmode="url" maxlength="200" dir="ltr" autocomplete="url" autocapitalize="none" spellcheck="false" placeholder="github.com/name" aria-describedby="gate-say" value="${esc(has)}"></label>
      <p class="say" id="gate-say" role="alert"></p>
      <button class="go">${T('احفظ')}</button>${has ? `<button type="button" class="plain" data-do="drop">${T('شيل البورتفوليو')}</button>` : ''}
      <button type="button" class="plain" data-do="back">${T('رجوع')}</button></form>`;
    const form = $('form', el),
      say = teller(form);
    const save = async (b, value) => {
      const label = b.textContent;
      b.disabled = true;
      b.textContent = T('لحظة…');
      const no = await mine.setPortfolio(value);
      if (!no) {
        play(value ? 'sent' : 'unsave');
        step = '';
        return entered();
      }
      b.disabled = false;
      b.textContent = label;
      play('no');
      say(WHY[no] ?? DOWN, form.portfolio);
    };
    form.onsubmit = e => {
      e.preventDefault();
      const value = form.portfolio.value.trim();
      if (!PAGE.test(value)) return say(WHY['bad-page'], form.portfolio);
      save($('.go', form), value);
    };
    form.onclick = e => {
      const b = e.target.closest('[data-do]');
      if (b) b.dataset.do === 'back' ? leave(el) : save(b, '');
    };
  };
  const draw = el => {
    if (step === 'folio') return page(el);
    if (step) return pass(el);
    if (mine.account.proving) return confirm(el);
    word = null;
    const why = reason();
    el.innerHTML = `<form class="gate" novalidate>
      <h1>${fresh ? T('اعمل حسابك') : T('تسجيل الدخول')}</h1>${why ? `<p class="why">${T('عشان تقدّم على {0}', `<b><bdi>${esc(why)}</bdi></b>`)}</p>` : ''}
      <div class="langs">
      <button type="button" data-fresh="1" aria-pressed="${fresh}">${T('حساب جديد')}</button>
        <button type="button" data-fresh="" aria-pressed="${!fresh}">${T('عندي حساب')}</button></div>
      <div class="notice" id="gate-notice">${i('Mail')}<p><b>${fresh ? T('استخدم الإيميل اللي بتقدّم بيه على الشغل') : T('ادخل بالإيميل اللي بتقدّم بيه على الشغل')}</b>${T('لازم يكون نفس الإيميل المكتوب في الـCV، لأن الشركات هترد عليه، وهو اللي هيظهر في الداشبورد.')}</p></div>
      <label>${T('إيميل التقديم')}<input name="email" type="email" required maxlength="254" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="name@example.com" aria-describedby="gate-notice gate-say" value="${esc(email)}"></label>
      ${
        fresh
          ? `${field()}<div class="ask" role="group" aria-labelledby="gate-folio"><p id="gate-folio">${T('عندك بورتفوليو؟')} <small>${T('اختياري')}</small></p>
      <div class="langs"><button type="button" data-folio="1" aria-pressed="${folio !== null}">${T('أيوه')}</button>
        <button type="button" data-folio="" aria-pressed="${folio === null}">${T('لسه')}</button></div>
      <label ${folio === null ? 'hidden' : ''}>${T('لينك البورتفوليو')}<input name="portfolio" type="text" inputmode="url" maxlength="200" dir="ltr" autocomplete="url" autocapitalize="none" spellcheck="false" placeholder="github.com/name" aria-describedby="gate-say" value="${esc(folio ?? '')}"><small>${T('هيتضاف في رسايلك للشركات.')}</small></label>
      <p class="later" ${folio === null ? '' : 'hidden'}>${T('مش مشكلة. تقدر تضيفه بعدين من الداشبورد.')}</p></div>`
          : ''
      }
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
      const own = e.target.closest('[data-folio]');
      if (own) {
        const yes = !!own.dataset.folio;
        folio = yes ? form.portfolio.value : null;
        form.querySelectorAll('[data-folio]').forEach(x => x.setAttribute('aria-pressed', x === own));
        form.portfolio.closest('label').hidden = !yes;
        $('.later', form).hidden = yes;
        play('tab');
        if (yes) form.portfolio.focus();
        return;
      }
      const b = e.target.closest('[data-fresh]');
      if (!b) return;
      if (fresh && folio !== null) folio = form.portfolio.value;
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
      if (fresh && folio !== null) {
        folio = form.portfolio.value.trim();
        if (folio && !PAGE.test(folio)) return say(WHY['bad-page'], form.portfolio);
      }
      if (form.password.value.length < 6) return say(WHY['bad-password'], form.password);
      if (fresh && !form.same.checked) return say(T('أكّد الأول إن ده الإيميل المكتوب في الـCV'), form.same);
      const go = $('.go', form);
      say('');
      go.disabled = true;
      // An address that is not in the CV is asked about once.
      if (fresh && right !== email) {
        go.textContent = T('بنراجع الـCV…');
        const lines = await linesOf(cv).catch(() => null);
        if (lines && holds(lines, email) === false) {
          const yes = await sure({
            title: T('الإيميل ده صح؟'),
            words: T('{0} مش مكتوب في الـCV اللي رفعته.', `\u2068${email}\u2069`),
            yes: T('صح، كمّل'),
            no: T('هراجعه'),
          });
          if (!yes) {
            go.disabled = false;
            go.textContent = T('اعمل الحساب');
            return form.email.focus();
          }
          right = email;
        }
      }
      go.textContent = fresh ? T('بنرفع الـCV…') : T('لحظة…');
      const why = await mine.enter(fresh, email, form.password.value, cv, folio ?? '');
      if (!why && mine.account.proving) {
        play('tab');
        confirm(el);
        return $('.code', el).focus();
      }
      if (!why) {
        play('sent');
        email = '';
        cv = folio = null;
        return entered();
      }
      go.disabled = false;
      go.textContent = fresh ? T('اعمل الحساب') : T('ادخل');
      play('no');
      say(
        WHY[why] ?? DOWN,
        {
          'bad-password': form.password,
          wrong: form.password,
          taken: form.email,
          'bad-email': form.email,
          'no-cv': form.cv,
          'not-pdf': form.cv,
          'big-cv': form.cv,
          'bad-page': form.portfolio,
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
    folio: () => {
      step = 'folio';
    },
    change: () => {
      step = 'change';
      email = mine.account.email;
    },
  };
};
