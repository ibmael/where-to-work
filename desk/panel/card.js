/* One company: its card, its tabs, and opening and closing it. */
import { photo } from '../basemap.js';
import { LOOK, domain, hasSite } from '../companies.js';
import { contacts, mails } from '../contacts.js';
import { $, esc, i } from '../dom.js';
import { fc } from '../geo.js';
import { RTL, T } from '../lang.js';
import { calm } from '../motion.js';
import { OWNER } from '../owner.js';
import { sound } from '../sound.js';
import { store } from './shared.js';

export function card(app) {
  const { drawList, land, mailNote, map, past, points, rowsEl, saved, state, ticket, track, wave } = app;
  // the visitor closed the way panel, so the next company opens without it
  const pick = (c, how = state.shut ? '' : 'go') => {
    sound.stop('fly');
    sound.play('open');
    wave.lit(null);
    app.stopTrip();
    state.company = c;
    state.turn++;
    state.tab = how;
    map.setFilter('n', ['!=', ['get', 'slug'], c.slug]);
    map.setFilter('p', ['!=', ['get', 'slug'], c.slug]);
    drawCard();
    app.showView('card');
    if (state.me && state.tab === 'go') app.planTrip();
    rowsEl.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-current', b.dataset.c === c.slug));
    if (!state.me || state.tab !== 'go') land(c, state.turn);
    else map.getSource('on').setData(points([c]));
  };

  const close = () => {
    sound.stop('fly');
    app.stopTrip();
    state.turn++;
    state.company = null;
    app.showView('list');
    if (state.sector) wave.lit(LOOK[state.sector][0]);
    map.setFilter('n', null);
    map.setFilter('p', null);
    for (const s of ['on', 'ring']) map.getSource(s).setData(fc([]));
    drawList(false);
  };

  const drawCard = () => {
    const c = state.company,
      l = mails(c),
      s = saved.has(c.slug),
      jobs = contacts[c.slug]?.careers;
    ticket.innerHTML = `<div class="hero" style="background-image:url('${photo(c.at, 150)}')">
      <button class="keep" aria-pressed="${s}" aria-label="${T('احفظ')}">${i(s ? 'BookmarkCheck' : 'Bookmark')}</button></div>
      <h2 class="n">${esc(c.name)}</h2>
        <p class="sub">${esc(c.about)} ${mailNote(c)}</p>${past(c) ? `<p class="told">${i('Check')}${past(c).status ? `${T('{0}، آخر تواصل {1}', track.state[past(c).status], track.ago(past(c).at))}` : T('بعتّ لها قبل كده')}</p>` : ''}${track
          .open(c.slug)
          .map(
            p =>
              `<a class="told job" target="_blank" rel="noopener" href="${/^https?:/.test(p.url) ? esc(p.url) : '#'}">${i('BriefcaseBusiness')}<span class="n">${esc(p.title)}</span></a>`,
          )
          .join('')}
      <div class="links">${hasSite(c) ? `<a target="_blank" rel="noopener" href="${esc(c.web)}">${i('Globe')}<bdi dir="ltr">${esc(domain(c))}</bdi></a>` : `<a target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(c.name + T(' الرياض'))}">${i('Search')}${T('دوّر على موقعها')}</a>`}${/^https?:/.test(jobs ?? '') ? `<a target="_blank" rel="noopener" href="${esc(jobs)}">${i('BriefcaseBusiness')}${T('صفحة الوظائف')}</a>` : ''}</div>
      <div class="side" role="tablist">
        <button role="tab" data-tab="go" aria-selected="${state.tab === 'go'}">${i('Route')}${T('وصّلني')}</button>
        <button role="tab" data-tab="cv" aria-selected="${state.tab === 'cv'}">${OWNER ? i('Send') + T('ابعت الـCV') : i('Send') + T('قدّم')}</button></div>
        <div class="pane"></div>`;
    if (state.tab === 'go') app.goPane();
    if (state.tab === 'cv') (OWNER ? app.cvPane : app.markPane)(c, l);
  };

  ticket.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const c = state.company;
    if (b.dataset.mark) return void app.mark(c, b.dataset.mark);
    if (b.dataset.cv) return void app.cvStep(c, b.dataset.cv);
    if (b.dataset.write) return void app.write(c, b);
    if (b.classList.contains('keep')) {
      saved.has(c.slug) ? saved.delete(c.slug) : saved.add(c.slug);
      store('wtw-pro-saved', [...saved]);
      const s = saved.has(c.slug);
      sound.play(s ? 'tea' : 'unsave');
      b.setAttribute('aria-pressed', s);
      b.innerHTML = i(s ? 'BookmarkCheck' : 'Bookmark');
      drawList(false);
      return;
    }
    if (b.dataset.tab === state.tab) return state.tab === 'go' ? app.leaveWay() : fold();
    if (b.dataset.tab) {
      state.shut = false;
      state.tab = b.dataset.tab;
      ticket.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b));
      state.tab === 'go' ? app.goPane() : (OWNER ? app.cvPane : app.markPane)(c, mails(c));
      if (!calm)
        $('.pane', ticket).animate(
          [
            { opacity: 0, translate: (state.tab === 'go') === RTL ? '2rem 0' : '-2rem 0' },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' },
        );
    }
  };
  /** Pressing the open tab again closes it. */
  const fold = () => {
    state.tab = '';
    sound.play('back');
    ticket.classList.remove('moving');
    ticket.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', false));
    $('.pane', ticket).innerHTML = '';
  };
  return { pick, close, drawCard, fold };
}
