/* The owner sends the CV to many companies, one letter each. */
import { match, sectors } from '../companies.js';
import { letter, mails, sender, sent } from '../contacts.js';
import { $, esc, i } from '../dom.js';
import { LANG, T } from '../lang.js';
import { calm, wait } from '../motion.js';
import { sound } from '../sound.js';
import { num, store } from './shared.js';

/** Seconds between two letters, and the most letters in a day. */
const PACE = 5,
  DAILY = 50;

export function ownerMailMany(app) {
  const { WHY, fromLine, party, past, picked, post, refreshList, root, sendOne, state, today, track, unlogged } = app;

  let only = 'new',
    queue = null,
    plang = 'en';

  const target = c => mails(c)[0].email;

  const able = () => {
    const seen = new Set(Object.values(sent.all).map(x => x.to));
    return match(state.query, state.sector).filter(
      c =>
        mails(c).length &&
        (only !== 'hr' || mails(c)[0].hr) &&
        !past(c) &&
        !sent.all[c.slug] &&
        !track.knows(target(c)) &&
        !seen.has(target(c)) &&
        seen.add(target(c)),
    );
  };

  const drawPost = () => {
    const l = able(),
      chosen = l.filter(c => picked.has(c.slug)).length,
      free = Math.max(0, DAILY - today()),
      t = store('wtw-pro-letter')?.[plang] ?? { subject: letter[plang].subject, body: letter[plang].body('{company}') };
    post.innerHTML = `<div class="sheet">
      <header>
      <h1>${T('ابعت الـCV لـ')}<b>${num(chosen)}</b> ${T('شركة')}</h1>
      <p>${T('{0}. رسالة لكل شركة لوحدها، واحدة كل {1} ثانية، و{2} في اليوم بالكتير عشان جوجل ما يحسبهاش رسايل مزعجة. فاضلك النهارده {3}.', fromLine(), PACE, DAILY, free)}</p></header>
      <div class="bar">
      <button data-p="new" aria-pressed="${only === 'new'}">${T('اللي لسه ما بعتلهمش')}</button>
        <button data-p="hr" aria-pressed="${only === 'hr'}">${T('إيميل توظيف بس')}</button>
        <select aria-label="${T('المجال')}"><option value="">${T('كل المجالات')}</option>${sectors.map(s => `<option value="${s.slug}" ${s.slug === state.sector ? 'selected' : ''}>${esc(s.name[LANG])}</option>`).join('')}</select>
        <button data-p="all">${chosen ? T('شيل الاختيار') : `${T('اختار أول {0}', Math.min(l.length, free))}`}</button></div>
      <div class="table" role="table">
        <div class="tr th" role="row"><span></span><span>${T('الشركة')}</span><span>${T('المجال والحي')}</span><span>${T('هتوصل على')}</span><span>${T('النوع')}</span></div>${
          l
            .map(
              c => `<label class="tr" role="row" data-r="${c.slug}">
          <input type="checkbox" value="${c.slug}" ${picked.has(c.slug) ? 'checked' : ''}><b class="n">${esc(c.name)}</b><span>${esc(c.about)}</span><bdi dir="ltr">${esc(target(c))}</bdi><u class="${mails(c)[0].hr ? 'hr' : ''}">${mails(c)[0].hr ? T('توظيف') : T('عام')}</u></label>`,
            )
            .join('') || `<p class="none">${T('مفيش شركات بالاختيارات دي')}</p>`
        }</div></div>
      <form class="paper">
        <div class="langs">
        <button type="button" data-l="en" aria-pressed="${plang === 'en'}">English</button>
        <button type="button" data-l="ar" aria-pressed="${plang === 'ar'}">${T('عربي')}</button></div>
        <label>${T('الموضوع')}<input name="subject" required maxlength="200" dir="auto" value="${esc(t.subject)}"></label>
        <label>${T('الرسالة، و{company} بتتبدّل باسم الشركة')}<textarea name="body" required maxlength="4800" dir="auto">${esc(t.body)}</textarea></label>
        <p class="file">${i('Paperclip')}<bdi dir="ltr">${esc(sender?.cvFileName ?? 'CV')}</bdi></p>
        <div class="run" role="status"></div>
        <button class="go" ${sender?.ready && chosen && free ? '' : 'disabled'}>${i('Send')}${T('راجع وابعت لـ{0}', num(Math.min(chosen, free)))}</button></form>`;
    if (queue) runBar();
  };

  const count = () => {
    const y = $('.sheet', post).scrollTop,
      x = $('.table', post).scrollTop;
    drawPost();
    $('.table', post).scrollTop = x;
    $('.sheet', post).scrollTop = y;
  };

  const keepWords = () => {
    const f = $('.paper', post);
    if (f)
      store('wtw-pro-letter', {
        ...store('wtw-pro-letter'),
        [plang]: { subject: f.subject.value, body: f.body.value },
      });
  };

  post.onchange = e => {
    if (e.target.type === 'checkbox') {
      e.target.checked ? picked.add(e.target.value) : picked.delete(e.target.value);
      count();
    } else if (e.target.tagName === 'SELECT') {
      state.sector = e.target.value;
      root.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x.dataset.s === state.sector));
      drawPost();
      refreshList();
    } else keepWords();
  };

  post.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.l) {
      keepWords();
      plang = b.dataset.l;
      count();
    }
    if (b.dataset.p === 'new' || b.dataset.p === 'hr') {
      only = b.dataset.p;
      drawPost();
    }
    if (b.dataset.p === 'all') {
      const l = able();
      if (l.some(c => picked.has(c.slug))) picked.clear();
      else l.slice(0, Math.max(0, DAILY - today())).forEach(c => picked.add(c.slug));
      count();
    }
    if (b.dataset.q === 'stop') queue.stop = true;
  };

  post.onsubmit = e => {
    e.preventDefault();
    if (queue) return;
    keepWords();
    const l = able()
        .filter(c => picked.has(c.slug))
        .slice(0, DAILY - today()),
      d = $('.paper', post);
    if (!l.length) return;
    sound.play('review');
    d.innerHTML = `<h2>${T('نبعت الـCV لـ{0} شركة؟', num(l.length))}</h2>
      <p>${T('{0}. هياخد حوالي {1} دقيقة، والصفحة لازم تفضل مفتوحة. الرسالة اللي اتبعتت مابترجعش.', fromLine(), Math.max(1, Math.round(((l.length - 1) * PACE) / 60)))}</p>
      <ul class="who">${l.map(c => `<li><span class="n">${esc(c.name)}</span><bdi dir="ltr">${esc(target(c))}</bdi></li>`).join('')}</ul>
      <button type="button" class="go yes">${i('Send')}${T('أيوه، ابعت لـ{0}', num(l.length))}</button>
      <div class="two">
      <button type="button" class="no">${T('لأ، استنى')}</button></div>`;
    $('.yes', d).onclick = () => {
      runAll(l, plang);
      drawPost();
    };
    $('.no', d).onclick = () => drawPost();
    d.scrollIntoView({ block: 'nearest' });
  };

  const runBar = () => {
    const el = $('.run', post);
    if (!el || !queue) return;
    el.innerHTML = `<div class="meter"><i style="width:${(queue.done / queue.all) * 100}%"></i></div>
      <p>${esc(queue.say)}</p>${queue.over ? '' : `<button type="button" data-q="stop">${i('CircleStop')}${T('وقّف')}</button>`}`;
    const g = $('.paper .go', post);
    if (g) g.disabled = !queue.over;
  };

  const leave = e => {
    e.preventDefault();
  };

  const runAll = async (l, lang) => {
    queue = { all: l.length, done: 0, stop: false, over: false, say: '' };
    sound.play('cylinder');
    addEventListener('beforeunload', leave);
    const left0 = $('.n0', root);
    left0.hidden = false;
    for (const [k, c] of l.entries()) {
      if (queue.stop) break;
      queue.say = `${T('بنبعت لـ {0}…', c.name)}`;
      runBar();
      left0.textContent = `${k}/${l.length}`;
      const code = await sendOne(c, target(c), lang),
        r = $(`[data-r="${c.slug}"]`, post);
      picked.delete(c.slug);
      if (code === 200) {
        queue.done++;
        if (k < l.length - 1) sound.play('sent');
        r?.classList.add('gone');
      } else if (code !== 400 && code !== 422) {
        queue.stop = true;
        queue.why = WHY[code] ?? WHY[0];
        break;
      } else (queue.bad ??= []).push(c.name);
      for (let s = PACE * (window.wtwPace ?? 1); s > 0 && k < l.length - 1 && !queue.stop; s--) {
        queue.say = `${T('اتبعت {0} من {1}. اللي بعدها كمان {2} ثانية', queue.done, l.length, s)}`;
        runBar();
        await wait(1000);
      }
    }
    removeEventListener('beforeunload', leave);
    left0.hidden = true;
    queue.over = true;
    sound.play(queue.why || !queue.done ? 'no' : 'delivered');
    if (!queue.why && queue.done) party(T('تم الإرسال'), T('رسالتك والـCV في الطريق لـ{0} شركة', num(queue.done)));
    queue.say = `${T('{0}اتبعت {1} من {2}{3}{4}', queue.why ? queue.why + '. ' : '', queue.done, l.length, queue.bad ? `${T('، ومانفعش: {0}', queue.bad.join(T('، ')))}` : '', unlogged.length ? `${T('. اتبعتت بس ما اتسجّلتش في التراكر: {0}', unlogged.splice(0).join(T('، ')))}` : '')}`;
    if (!post.hidden) {
      count();
      if (queue.done && !calm)
        $('.sheet h1 b', post).animate([{ scale: 1.6 }, { scale: 1 }], {
          duration: 500,
          easing: 'cubic-bezier(.2,1.6,.4,1)',
        });
    }
    const old = queue;
    queue = null;
    const el = $('.run', post);
    if (el) el.innerHTML = `<p>${esc(old.say)}</p>`;
  };
  return { drawPost };
}
