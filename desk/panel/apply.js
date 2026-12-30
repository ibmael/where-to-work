/* A visitor's application: the letter written from their CV, sending it, and recording it. */
import * as gmail from '../send.js';
import * as mine from '../mine.js';
import { hasSite, linkedIn as pageOf } from '../companies.js';
import { pages } from '../contacts.js';
import { letter as application, factsOf } from '../cv-letter.js';
import { linesOf } from '../cv-text.js';
import { $, esc, i } from '../dom.js';
import { RTL, T } from '../lang.js';
import { sound } from '../sound.js';
import { store } from './shared.js';

export function apply(app) {
  const { cheer, drawCard, drawList, root, state, ticket, track } = app;
  const linkedIn = c => pageOf(c, pages[c.slug]);

  const doors = c =>
    `<h3>${T('صفحات الشركة')}</h3>
      <div class="doors">${hasSite(c) ? `<a target="_blank" rel="noopener" href="${esc(c.web)}">${i('Globe')}${T('موقع الشركة')}</a>` : ''}<a target="_blank" rel="noopener" href="${esc(linkedIn(c))}">${i(pages[c.slug] ? 'BriefcaseBusiness' : 'Search')}${pages[c.slug] ? 'LinkedIn' : T('دوّر عليها في LinkedIn')}</a></div>`;

  const steps = () =>
    `<h3>${T('قدّم بالـCV بتاعك')}</h3>${
      mine.account.cv
        ? '<div class="words"></div>'
        : mine.account.email === null
          ? `<p>${T('لازم حساب الأول: إيميلك والـCV بتاعك. بعدها هنكتبلك الرسالة وتبعتها من هنا.')}</p>
        <button class="first-in" data-cv="up">${i('LogIn')}${T('اعمل حساب أو ادخل')}</button>`
          : `<button data-cv="up">${i('Paperclip')}${T('ارفع الـCV بتاعك')}</button>`
    }`;
  /** The application, written from the visitor's CV. What they change stays while the page is open. */
  let known = null;
  const keyOf = (slug, lang) => `${slug} ${lang} ${mine.account.cv} ${mine.account.portfolio}`;

  const drafts = new Map(),
    boxes = new Map(),
    facts = async () => {
      const f = await mine.cvFile();
      if (!f) return null;
      if (known?.f !== f) known = { f, it: factsOf(await linesOf(f).catch(() => [])) };
      return known.it;
    };
  /** Letters on their way, letters that left without being recorded, and why a letter did not leave. They outlive the form, which is drawn again whenever the visitor moves about. */
  const flying = new Set(),
    gone = new Set(),
    trouble = new Map(),
    /** Companies whose address had a letter before, after the visitor was told so. The next press means it. */
    warned = new Set();

  let holder,
    asked = 0;
  /** Nothing one person wrote is left for the next one who signs in on this page. */
  const mineOnly = () => {
    if (holder === mine.account.email) return;
    holder = mine.account.email;
    known = null;
    for (const kept of [drafts, flying, gone, trouble, warned, boxes]) kept.clear();
  };
  /** Back from Google: the letter is as it was left, and one more press sends it. */
  let waitingLetter = null;

  const takeBack = async () => {
      const b = await gmail.returned();
      if (!b || b.email !== mine.account.email || !b.letter) return;
      const { slug, lang, subject, body } = b.letter;
      drafts.set(keyOf(slug, lang), { subject, body });
      waitingLetter = { slug, lang };
      b.why ? trouble.set(slug, b.why) : allowed.add(slug);
    },
    allowed = new Set();

  const drawLetter = async (c, lang) => {
    const box = $('.words', ticket);
    if (!box) return;
    mineOnly();
    const turn0 = ++asked;
    await takeBack();
    if (waitingLetter?.slug === c.slug) {
      lang ??= waitingLetter.lang;
      waitingLetter = null;
    }
    if (!known) box.innerHTML = `<p class="say" role="status">${T('بنكتب رسالتك من الـCV…')}</p>`;
    const [f, box1] = await Promise.all([facts(), boxes.has(c.slug) ? boxes.get(c.slug) : mine.mailbox(c.slug)]);
    if (box1) boxes.set(c.slug, box1);
    const { to, sentOn } = box1 ?? {};
    if (!box.isConnected || turn0 !== asked) return;
    const busy = flying.has(c.slug),
      left = gone.has(c.slug),
      why = trouble.get(c.slug);
    const straight = gmail.direct(mine.account.email);
    if (to && straight) gmail.ready().catch(() => {});
    if (!f) {
      box.innerHTML = `<p class="say" role="status">${T('الـCV ما اتفتحش. جرّب تاني.')}</p>`;
      return;
    }
    lang ??= f.arabic ? 'ar' : 'en';
    const key = keyOf(c.slug, lang),
      d =
        drafts.get(key) ??
        application(f, lang === 'ar' ? c.ar : c.en, lang, mine.account.email, mine.account.portfolio);
    box.innerHTML = `<form dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
      <p class="say">${f.readable && (f.summary || f.skills.length > 1 || f.title) ? T('مكتوبة من كلام الـCV بتاعك. راجعها وعدّلها قبل ما تبعت.') : T('ماقدرناش نقرا كلام كفاية من الـCV، فكمّل الرسالة بنفسك.')}</p>
      <div class="langs">
      <button type="button" data-write="en" aria-pressed="${lang === 'en'}">English</button>
      <button type="button" data-write="ar" aria-pressed="${lang === 'ar'}">${T('عربي')}</button></div>
      <input name="subject" maxlength="200" dir="auto" aria-label="${T('الموضوع')}" value="${esc(d.subject)}">
      <textarea name="body" maxlength="5000" dir="auto" aria-label="${T('الرسالة')}">${esc(d.body)}</textarea>${
        to
          ? `<p class="say to">${T('هتوصل لـ {0}', `<bdi dir="ltr">${esc(to)}</bdi>`)}<br>${straight ? T('من {0}، ومعاها الـCV بتاعك.', `<bdi dir="ltr">${esc(mine.account.email)}</bdi>`) : `${T('هتفتح جاهزة في إيميلك، وترفق إنت الـCV من جهازك.')} <a href="/api/cv" download>${T('مش على الجهاز ده؟ نزّله')}</a>`}</p>
        ${sentOn && !busy && !left ? `<p class="say before">${T('بعتّ لنفس الإيميل ده قبل كده: {0}.', when(sentOn))}</p>` : ''}
        <button type="button" class="go" data-write="send" ${busy || left ? 'disabled' : ''}>${busy ? T('بنبعت…') : left ? T('اتبعتت') : warned.has(c.slug) ? T('ابعت تاني') : T('ابعت الرسالة')}</button>`
          : `<p class="say to">${to === null ? T('الشركة دي مش ناشرة إيميل. انسخ الرسالة وقدّم من صفحاتها اللي تحت.') : T('إيميل الشركة ما وصلش. اقفل الصفحة دي وافتحها تاني.')}</p>
        <button type="button" class="go" data-write="copy">${T('انسخ الرسالة')}</button>`
      }${straight && !store('wtw-gmail') ? `<p class="say first">${T('أول مرة بس: Google هتقول إنها لسه ما راجعتش الموقع. دوس Advanced، وبعدها Go to.')}</p>` : ''}<p class="say result" role="status">${left ? T('الرسالة اتبعتت، بس ما اتسجّلتش في الداشبورد.') : why ? UNSENT[why] : allowed.has(c.slug) ? T('Google وافقت. راجع رسالتك ودوس «ابعت الرسالة».') : ''}</p>
      <button type="button" class="around" data-write="around" ${why && !left && wayRound(why) ? '' : 'hidden'}>${i('Mail')}${T('افتحها في Gmail بدل كده')}</button>
      <button type="button" data-mark="Email" class="log" ${left ? '' : 'hidden'}>${i('Check')}${T('بعتّها، سجّلها')}</button></form>`;
    box.querySelectorAll('.say,.around,.log').forEach(p => (p.dir = RTL ? 'rtl' : 'ltr'));
    const form = $('form', box);
    if (busy) hold(form, true);
    form.onsubmit = e => e.preventDefault();
    form.oninput = () => drafts.set(key, { subject: form.subject.value, body: form.body.value });
  };

  const write = async (c, b) => {
    const how = b.dataset.write;
    if (how === 'send' || how === 'around') return dispatch(c, b, how === 'around');
    if (how !== 'copy') {
      sound.play('tab');
      await drawLetter(c, how);
      return void $(`[data-write=${how}]`, ticket)?.focus();
    }
    const form = $('.words form', ticket),
      ok = await navigator.clipboard.writeText(form.body.value).then(
        () => true,
        () => false,
      );
    if (!ok) form.body.select();
    sound.play(ok ? 'sent' : 'no');
    b.textContent = ok ? T('اتنسخت') : T('اتحددت. انسخها بنفسك');
    setTimeout(() => (b.textContent = T('انسخ الرسالة')), 2200);
  };

  const hold = (form, on) =>
      [form.subject, form.body, ...form.querySelectorAll('.langs button')].forEach(f => (f.disabled = on)),
    wayRound = why => !['unsure', 'many'].includes(why);

  const when = day => (track.linked ? track.ago(day) : day);
  const UNSENT = {
    closed: T('Google ما اداتش الإذن، وما اتبعتش حاجة. جرّب تاني، أو افتحها في Gmail وابعتها بنفسك.'),
    refused: T('Google محتاجة موافقتك على الإرسال. اضغط تاني وعلّم على الاختيار.'),
    other: T('ده مش الإيميل اللي سجّلت بيه. اختار نفس الإيميل.'),
    many: T('Gmail وقّف الإرسال شوية. جرّب بعد شوية.'),
    unsure: T('مش متأكدين إنها اتبعتت. بص في «المرسل» في Gmail قبل ما تبعت تاني.'),
    google: T('Google مش بترد. ما اتبعتش حاجة، جرّب تاني.'),
  };
  /** One press, one email: from the visitor's own address, with their CV, to the company. */
  const dispatch = async (c, b, around) => {
    const form = b.form,
      told = $('.result', form),
      log = $('.log', form),
      say = t => (told.textContent = t),
      mail = {
        from: mine.account.email,
        to: boxes.get(c.slug)?.to,
        subject: form.subject.value.trim(),
        body: form.body.value.trim(),
        file: known?.f,
      };
    if (flying.has(c.slug) || gone.has(c.slug)) return;
    if (!mail.subject || !mail.body) {
      say(T('اكتب الموضوع والرسالة الأول.'));
      return sound.play('no');
    }
    const elsewhere = around || !gmail.direct(mail.from),
      again = warned.has(c.slug);
    const redraw = () => {
      if (state.company === c && state.tab === 'cv' && !form.isConnected) drawLetter(c);
    };
    flying.add(c.slug);
    b.disabled = true;
    hold(form, true);
    say(T('بنراجع إنك ما بعتّش لهم قبل كده…'));
    // a letter from another mail program is remembered when the visitor says that it left
    const asked = await (elsewhere ? mine.mailbox(c.slug) : mine.claim(c.slug, again));
    flying.delete(c.slug);
    b.disabled = false;
    hold(form, false);
    say('');
    if (!asked) {
      sound.play('no');
      redraw();
      return say(T('ما قدرناش نراجع إنت بعتّ لهم قبل كده ولا لأ، فما اتبعتش حاجة. جرّب تاني.'));
    }
    if (asked.sentOn && !again) {
      warned.add(c.slug);
      boxes.set(c.slug, { to: mail.to, sentOn: asked.sentOn });
      redraw();
      sound.play('no');
      say(T('بعتّ لنفس الإيميل ده قبل كده: {0}. ما اتبعتش حاجة دلوقتي. لو متأكد، دوس تاني.', when(asked.sentOn)));
      const go = $('[data-write=send]', form);
      go.textContent = T('ابعت تاني');
      // the second half of a double click is not an answer
      go.disabled = b.disabled = true;
      return void setTimeout(() => (go.disabled = b.disabled = false), 1200);
    }
    if (elsewhere) {
      log.hidden = false;
      b.disabled = true;
      setTimeout(() => (b.disabled = false), 3000);
      const long = gmail.open(mail);
      if (long) navigator.clipboard.writeText(mail.body).catch(() => {});
      return say(
        long ? T('الرسالة طويلة فاتنسخت. الصقها، وارفق الـCV من جهازك، وابعت.') : T('ارفق الـCV من جهازك وابعت.'),
      );
    }
    b.disabled = true;
    b.textContent = T('بنبعت…');
    say('');
    trouble.delete(c.slug);
    allowed.delete(c.slug);
    flying.add(c.slug);
    hold(form, true);
    try {
      await gmail.send(mail);
    } catch (e) {
      // when it may have left, it stays remembered, and the next press is asked about it
      if (e.message === 'unsure') warned.delete(c.slug);
      else if (asked.first) await mine.unclaim(c.slug);
      if (e.message === 'popup') {
        say(T('بنفتح Google هنا، وهترجع لرسالتك زي ما هي…'));
        sessionStorage.setItem('wtw-back', JSON.stringify({ slug: c.slug, tab: 'cv', view: 'card', q: state.query }));
        return gmail.leaveToAsk(mail.from, {
          slug: c.slug,
          lang: $('.langs [aria-pressed=true]', form).dataset.write,
          subject: form.subject.value,
          body: form.body.value,
        });
      }
      const why = UNSENT[e.message] ? e.message : 'google';
      sound.play('no');
      flying.delete(c.slug);
      trouble.set(c.slug, why);
      hold(form, false);
      b.disabled = false;
      b.textContent = warned.has(c.slug) ? T('ابعت تاني') : T('ابعت الرسالة');
      $('.around', form).hidden = !wayRound(why);
      say(UNSENT[why]);
      return redraw();
    }
    store('wtw-gmail', 1);
    warned.delete(c.slug);
    boxes.delete(c.slug);
    sound.play('delivered');
    cheer(c);
    b.textContent = T('اتبعتت');
    // someone else signed in meanwhile; a moment without an answer from the accounts is not that
    if (mine.account.email && mine.account.email !== mail.from) return;
    const kept = await mine.add(c.name, c.slug, 'Email', mail);
    if (!kept) {
      flying.delete(c.slug);
      gone.add(c.slug);
      log.hidden = false;
      redraw();
      return say(T('الرسالة اتبعتت، بس ما اتسجّلتش في الداشبورد.'));
    }
    await track.refresh();
    flying.delete(c.slug);
    if (!track.was(c.slug)) gone.add(c.slug);
    app.noted();
    drawList();
    if (state.company === c) drawCard();
  };

  const cvStep = async (c, how) => {
    if (how === 'up') {
      state.wanted = { c };
      app.showView('track');
    }
  };

  const markPane = c => {
    if (mine.account.cv && !track.was(c.slug)) queueMicrotask(() => drawLetter(c));
    const was = track.was(c.slug);
    $('.pane', ticket).innerHTML = was
      ? `<div class="mark">
        <p>${T('مسجّلة في الداشبورد بتاعك.')}</p>
        <button data-mark="show">${i('Inbox')}${T('افتح الداشبورد')}</button>
        <button data-mark="drop">${i('X')}${T('امسح التسجيل')}</button>${doors(c)}</div>`
      : `<div class="mark">${steps()}${doors(c)}</div>`;
  };

  const mark = async (c, how) => {
    if (how === 'show') {
      track.aim(c.slug);
      app.showView('track');
      return $('.tls .open', app.views.track)?.scrollIntoView({ block: 'nearest' });
    }
    if (how !== 'drop' && (mine.account.email === null || (mine.account.email && !mine.account.cv))) {
      state.wanted = { c, how };
      return app.showView('track');
    }
    ticket.querySelectorAll('[data-mark]').forEach(b => (b.disabled = true));
    const kept =
      how === 'drop'
        ? await mine.drop(track.was(c.slug).id)
        : await mine.add(c.name, c.slug, how, {
            to: boxes.get(c.slug)?.to,
            subject: $('.words form', ticket)?.subject.value,
          });
    if (!kept && mine.account.email === null) {
      state.wanted = { c, how };
      return app.showView('track');
    }
    if (kept) {
      gone.delete(c.slug);
      warned.delete(c.slug);
      boxes.delete(c.slug); // the day of the first letter is asked for again
    }
    sound.play(!kept ? 'no' : how === 'drop' ? 'unsave' : how === 'Email' ? 'delivered' : 'sent');
    if (kept && how === 'Email') cheer(c);
    if (state.company !== c && kept) {
      await track.refresh();
      app.noted();
      return drawList();
    }
    if (state.company !== c) return;
    if (!kept) {
      ticket.querySelectorAll('[data-mark]').forEach(b => (b.disabled = false));
      ($('.result', ticket) ?? $('.mark p', ticket)).textContent = T('ما اتسجّلش، الحسابات مش بترد. جرّب تاني.');
      return;
    }
    await track.refresh();
    app.noted();
    drawList();
    if (state.company === c) drawCard();
  };

  track.onEnter(
    async () => {
      await track.refresh();
      if (mine.account.email && !mine.account.cv) {
        drawList();
        return root.dataset.view === 'track' ? track.draw(app.views.track) : undefined;
      }
      const w = state.wanted;
      state.wanted = null;
      if (w?.how && !track.was(w.c.slug)) {
        await mine.add(w.c.name, w.c.slug, w.how);
        await track.refresh();
      }
      app.noted();
      drawList();
      if (root.dataset.view !== 'track') return;
      if (w && state.company === w.c) {
        drawCard();
        app.showView('card');
      } else track.draw(app.views.track);
    },
    () => state.wanted?.c.name,
  );
  return { write, cvStep, markPane, mark };
}
