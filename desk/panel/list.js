/* The list of companies: search, filters and rows. */
import * as mine from '../mine.js';
import { show as onTab } from '../badge.js';
import { LOOK, by, match } from '../companies.js';
import { mailOf, mails, sent } from '../contacts.js';
import { $, esc, i, phone } from '../dom.js';
import { metres } from '../geo.js';
import { LANG, T } from '../lang.js';
import { calm } from '../motion.js';
import { OWNER } from '../owner.js';
import { formatDistance } from '../trip-directions.js';
import { ACCENT, num } from './shared.js';

export function list(app) {
  const { input, map, market, past, points, post, root, rowsEl, saved, state, track, wave, withJobs } = app;

  const also = new Set();
  // these narrow the list on top of the mode, so "has an email" and "not applied" work together
  const inMode = {
    all: () => true,
    jobs: c => withJobs.includes(c),
    mail: mailOf,
    unsent: c => !past(c),
    hr: c => mails(c).some(x => x.hr),
    saved: c => saved.has(c.slug),
    sent: c => past(c),
  };

  const list = () => {
    const l = match(state.query, state.sector).filter(c => inMode[state.mode](c) && [...also].every(k => inMode[k](c)));
    return state.me && root.dataset.near
      ? [...l].sort((a, b) => metres(a.at, state.me.at) - metres(b.at, state.me.at))
      : l;
  };

  const mailNote = c => {
    const has = mailOf(c);
    return has === undefined
      ? ''
      : `<u class="at ${has ? 'has' : ''}">${i(has ? 'MailCheck' : 'MailX')}${!has ? T('ملهاش إيميل') : mails(c).some(x => x.hr) ? T('ليها إيميل توظيف') : T('ليها إيميل')}</u>`;
  };

  const row = c =>
    `<button class="row" data-c="${c.slug}" aria-current="${c === state.company}"><i class="tile" style="--c:${c.look[0]}">${i(c.look[1] ?? 'Briefcase')}</i><span><b class="n">${esc(c.name)}</b><small>${esc(c.about)}</small></span><em>${state.me ? `<b>${formatDistance(metres(c.at, state.me.at), LANG)}</b>` : ''}${past(c) ? `<u class="ok">${past(c).status && past(c).status !== 'Sent' ? track.state[past(c).status] : T('اتبعت')}</u>` : track.open(c.slug).length ? `<u class="hr">${T('وظيفة مفتوحة')}</u>` : ''}${mailNote(c)}</em></button>`;

  const waiting = () => {
    // the number is how many companies were applied to; the dot says that something waits for an answer
    const n = track.count() ?? 0,
      waits = track.urgent();
    $('.n1', root).hidden = !n;
    $('.n1', root).innerHTML =
      `${num(n)}<span class="sr"> ${T('تقديم')}${waits ? `، ${T('{0} محتاجينك', waits)}` : ''}</span>`;
    $('.n1', root).classList.toggle('due', !!waits);
    onTab(track.urgent(), track.next());
  };
  /** Someone who is signed out is told, on the dashboard's own button, that an account comes first. */
  const door = () => {
    const b = $('.follow', root),
      out = !OWNER && mine.account.email === null;
    if (b.dataset.out === String(out)) return;
    b.dataset.out = out;
    $('i', b).outerHTML = i(out ? 'LogIn' : 'Inbox');
    $('span', b).innerHTML = out
      ? `<strong>${T('ادخل الداشبورد')}</strong><small>${T('اعمل حساب الأول عشان تقدّم وتتابع')}</small>`
      : T('الداشبورد');
  };

  const drawList = (pins = true) => {
    door();
    const l = list();
    $('.found', root).textContent = `${T('{0} شركة', num(l.length))}`;
    $('.mine', root).textContent = track.count() ?? Object.keys(sent.all).length;
    waiting();
    rowsEl.innerHTML =
      l.slice(0, state.limit).map(row).join('') ||
      `<p class="none">${state.mode === 'saved' ? T('لسه ما حفظتش شركات') : state.mode === 'sent' && !state.query && !state.sector && !also.size ? (OWNER ? T('لسه ما بعتّش لحد') : mine.account.email ? T('لسه ما قدّمتش على شركة. افتح شركة وابعت رسالتك.') : T('ادخل حسابك من الداشبورد عشان تشوف الشركات اللي قدّمت عليها.')) : T('مفيش شركات بالاختيارات دي')}</p>`;
    if (pins) {
      map.getSource('p').setData(points(l));
      state.shown = l;
    }
  };

  const refreshList = fresh => {
    state.limit = 60;
    rowsEl.scrollTop = 0;
    market.scrollTop = Math.min(market.scrollTop, rowsEl.offsetTop - $('.cols', root).offsetHeight);
    rowsEl.classList.remove('fresh');
    drawList();
    if (fresh) {
      void rowsEl.offsetWidth; // restarts the animation
      rowsEl.classList.add('fresh');
    }
  };
  // On a small screen the whole panel scrolls, not the list alone, and it grows to make room for the list.
  const more = el => {
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 300 && state.limit < list().length) {
      state.limit += 60;
      drawList(false);
    }
  };

  rowsEl.onscroll = () => more(rowsEl);

  market.onscroll = () => {
    if (market.hidden || !market.scrollTop) return;
    if (phone() && market.scrollTop > 24) root.classList.add('tall');
    more(market);
  };

  const moveInk = () => {
    const b = $('.modes [aria-pressed=true]', root),
      k = $('.ink', root);
    k.style.width = b.offsetWidth + 'px';
    k.style.translate = `${b.offsetLeft}px 0`;
  };

  market.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.c) return app.pick(by.get(b.dataset.c));
    if (b.dataset.mode) {
      state.mode = b.dataset.mode;
      root.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b));
      moveInk();
      return refreshList(true);
    }
    if (b.dataset.also) {
      const k = b.dataset.also;
      also.has(k) ? also.delete(k) : also.add(k);
      b.setAttribute('aria-pressed', also.has(k));
      return refreshList(true);
    }
    if ('s' in b.dataset) {
      state.sector = b.dataset.s;
      root.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x === b));
      b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
      const from = state.shown;
      refreshList(true);
      wave.run(from, state.shown, state.sector ? LOOK[state.sector][0] : ACCENT, !!state.sector);
      return;
    }
    if (b.classList.contains('many')) return app.showView('post');
    if (b.classList.contains('follow')) return app.showView('track');
    if (b.classList.contains('near')) {
      if (root.dataset.near) {
        delete root.dataset.near;
        b.setAttribute('aria-pressed', false);
        return refreshList(true);
      }
      app.locate().then(ok => {
        if (ok) {
          root.dataset.near = 1;
          b.setAttribute('aria-pressed', true);
          refreshList(true);
        }
      });
    }
  };

  input.oninput = () => {
    state.query = input.value;
    if (!post.hidden) return app.drawPost();
    if (root.dataset.view === 'track') return track.search(state.query);
    if (state.company) app.close();
    refreshList();
  };
  return { mailNote, waiting, drawList, refreshList, moveInk };
}
