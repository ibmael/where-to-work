/* Moving between the list, a company, mass sending and the dashboard, and what a click on the map does. */
import { near } from '../badge.js';
import { by } from '../companies.js';
import { $ } from '../dom.js';
import { RTL } from '../lang.js';
import { calm } from '../motion.js';
import { OWNER } from '../owner.js';
import { sound } from '../sound.js';
import { ms } from './shared.js';

export function views(app) {
  const {
    close,
    drawList,
    drawPost,
    hint,
    locate,
    map,
    market,
    moveInk,
    pick,
    planTrip,
    post,
    refreshList,
    root,
    setAerial,
    setPlace,
    state,
    ticket,
    tools,
    track,
    waiting,
  } = app;

  const back = $('.back', root),
    views = { list: market, card: ticket, post, track: $('.track', root) };

  views.track.onclick = async e => {
    await track.click(e);
    OWNER ? waiting() : drawList();
    noted();
  };
  // The countdown moves every half minute. The record is read again every five, but not while it is open in front of you.
  // What you did yourself makes no ring; only a number that grew on its own does.
  let told = track.urgent(),
    nearness = near(track.next());

  const noted = () => {
    told = track.urgent();
    nearness = near(track.next());
  };

  const chime = () => {
    const c = told,
      n = nearness;
    noted();
    if (nearness > n) sound.play('soon');
    else if (told > c) sound.play('alert');
  };

  let read = Date.now();

  const tick = async () => {
    if (track.linked && root.dataset.view !== 'track' && Date.now() - read > 3e5) {
      read = Date.now();
      await track.refresh(true);
    }
    waiting();
    chime();
  };

  // coming back to the page, perhaps from the phone app: what was changed there is shown here
  document.addEventListener('visibilitychange', async () => {
    if (OWNER || document.hidden || Date.now() - read < 2e4) return;
    read = Date.now();
    await track.refresh(true);
    drawList(false);
    noted();
    if (root.dataset.view === 'track' && !document.activeElement?.matches('input')) track.draw(views.track, true);
  });
  setInterval(tick, 3e4);

  document.addEventListener('visibilitychange', () => document.hidden || tick());

  track.onMap(c => pick(c));

  /** The phone's own back button goes back inside the page before it leaves the page. */
  let leaving = false;
  if (history.state?.deep) history.replaceState(null, '');
  const remember = deeper => {
    if (deeper && !history.state?.deep) history.pushState({ deep: true }, '');
    else if (!deeper && history.state?.deep && !leaving) {
      leaving = true;
      history.back();
    }
  };
  addEventListener('popstate', () => {
    const inside = root.dataset.view !== 'list';
    if (leaving) {
      leaving = false;
      if (inside) remember(true);
      return;
    }
    if (!inside || history.state?.deep) return;
    // on the way, the first press stops the directions and keeps the company open
    if (state.trip?.moving || state.hop?.moving) {
      app.follow.halt();
      app.goPane();
      return remember(true);
    }
    back.onclick();
  });

  const showView = v => {
    if (v === root.dataset.view && !views[v].hidden) return;
    const deeper = v !== 'list',
      cue = { list: 'back', post: 'post', track: 'follow' }[v];
    if (cue) sound.play(cue);
    root.dataset.view = v;
    remember(deeper);
    root.classList.remove('tall');
    for (const [k, el] of Object.entries(views)) el.hidden = k !== v;
    back.hidden = !deeper;
    // what was looked for on the map would hide most of the dashboard, so the box starts empty there and comes back after it
    $('.find input', root).value = v === 'track' ? '' : state.query;
    if (v === 'post') drawPost();
    if (v !== 'track') {
      state.wanted = null;
      root.classList.remove('out');
    }
    if (v === 'track') {
      track.search('');
      track.draw(views.track);
      track.refresh().then(() => {
        drawList();
        if (root.dataset.view === 'track') track.draw(views.track, true);
      });
    }
    if (v === 'list') moveInk();
    if (!calm)
      views[v].animate(
        [
          { opacity: 0, translate: deeper === RTL ? '-3rem 0' : '3rem 0' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' },
      );
  };

  back.onclick = () => {
    if (root.dataset.view === 'card') close();
    else if (state.wanted && state.company === state.wanted.c) showView('card');
    else {
      showView('list');
      refreshList();
    }
  };

  $('.grip', root).onclick = () => {
    if (!root.classList.toggle('tall')) market.scrollTop = 0;
  };

  tools.onclick = e => {
    const t = e.target.closest('button')?.dataset.t;
    if (t === 'kind') setAerial(!state.photoOn);
    if (t === 'in' || t === 'out') map.easeTo({ zoom: map.getZoom() + (t === 'in' ? 1 : -1), duration: ms(350) });
    if (t === 'tilt') map.easeTo({ pitch: map.getPitch() > 20 ? 0 : 55, duration: ms(800) });
    if (t === 'me') {
      if (state.trip?.moving || state.hop?.moving) return app.follow.centre();
      locate().then(ok => ok && map.flyTo({ center: state.me.at, zoom: 15, duration: ms(1400) }));
    }
  };

  map.on('click', e => {
    if (state.choosing) {
      state.choosing = false;
      hint.hidden = true;
      setPlace({ at: [e.lngLat.lng, e.lngLat.lat], accuracy: 0, live: false });
      state.trip = null;
      return void planTrip();
    }
    // a finger that slips on the map must not end the trip
    if (state.trip?.moving || state.hop?.moving) return;
    const f = map.queryRenderedFeatures(e.point, { layers: ['n', 'p'] })[0];
    if (f) pick(by.get(f.properties.slug));
  });

  for (const k of ['n', 'p']) {
    map.on('mouseenter', k, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', k, () => (map.getCanvas().style.cursor = ''));
  }
  return { views, noted, showView };
}
