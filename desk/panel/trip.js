/* The panel for the way there, and following the visitor while they move. */
import { $, esc, i } from '../dom.js';
import { fc } from '../geo.js';
import { LANG, T } from '../lang.js';
import { sound } from '../sound.js';
import { describeStep, formatDistance, formatDuration, stepIcon } from '../trip-directions.js';
import { distanceBetween, locateOn, toLine } from '../trip-line.js';
import { ACCENT, ms, store } from './shared.js';

export function trip(app) {
  const {
    colourOf,
    drawWay,
    fx,
    hint,
    leaveWay,
    locate,
    map,
    panel,
    planTrip,
    remaining,
    root,
    setPlace,
    state,
    ticket,
    transit,
  } = app;

  const ICON = {
    left: 'CornerUpLeft',
    right: 'CornerUpRight',
    back: 'Undo2',
    straight: 'ArrowUp',
    round: 'RotateCw',
    flag: 'Flag',
  };

  const mins = t => formatDuration(t * 60, LANG),
    far = d => formatDistance(d, LANG),
    badge = l =>
      `<i class="bus" style="--l:${colourOf(l)}">${i(l.ride.k === 'm' ? 'TrainFront' : 'Bus')}${l.ride.n}</i>`,
    stopsWord = n =>
      n === 1 ? T('محطة واحدة') : n === 2 ? T('محطتين') : n < 11 ? `${T('{0} محطات', n)}` : `${T('{0} محطة', n)}`;

  const called = l =>
    l.ride.k === 'm' ? `${T('المترو {0} (خط {1})', T(l.ride.name), l.ride.n)}` : `${T('باص {0}', l.ride.n)}`;
  /** Where the visitor is on the metro and bus plan: the leg, and the stops still to go. */
  const onHop = () => {
    const o = state.hop.options[state.hop.on];
    let bestLeg = state.hop.leg ?? 0,
      off = Infinity;
    for (let x = state.hop.leg ?? 0; x < o.legs.length; x++) {
      const d = locateOn(toLine(o.legs[x].path), state.me.at).offset;
      if (d < off - 40) {
        off = d;
        bestLeg = x;
      }
    }
    state.hop.leg = bestLeg;
    state.hop.off = off;
    const l = o.legs[bestLeg];
    if (!l.ride) return { l, left: distanceBetween(state.me.at, l.path.at(-1)) };
    const w = toLine(l.path),
      here = locateOn(w, state.me.at).along;
    return { l, stops: l.stopsAt.filter(p => locateOn(w, p).along > here + 60).length };
  };

  const hopTurn = () => {
    const { l, left: d, stops } = onHop();
    return l.ride
      ? `<div class="turn" style="--l:${colourOf(l)}">${i(l.ride.k === 'm' ? 'TrainFront' : 'Bus')}<div><b>${stops > 1 ? `${T('فاضل {0}', stopsWord(stops))}` : T('انزل المحطة الجاية')}</b><span>${T('{0}، وتنزل في {1}', esc(called(l)), esc(l.to))}</span></div></div>`
      : `<div class="turn">${i('Footprints')}<div><b>${far(d)}</b><span>${T('امشي لحد {0}', esc(l.end ? T('الشركة') : T('محطة ') + l.to))}</span></div></div>`;
  };

  const legsHtml = o =>
    `<ol class="legs">${o.legs
      .map(l =>
        l.ride
          ? `<li class="ride" style="--l:${colourOf(l)}"><i class="n9">${i(l.ride.k === 'm' ? 'TrainFront' : 'Bus')}</i>
        <div><b>${T('اركب {0}', esc(called(l)))}</b><span>${T('من {0}', esc(l.from))}</span><span>${T('اتجاه {0}، {1}، {2}', esc(l.toward), stopsWord(l.count), mins(l.minutes))}</span><b>${T('انزل في {0}', esc(l.to))}</b></div></li>`
          : l.walk < 25 && !l.end
            ? ''
            : `<li><i class="n9">${i('Footprints')}</i>
        <div><b>${l.change ? T('بدّل، وامشي') : T('امشي')} ${mins(l.minutes)}</b><span>${T('{0} لحد {1}', far(l.walk), esc(l.end ? T('باب الشركة') : l.to))}</span></div></li>`,
      )
      .join('')}</ol>`;

  const goPane = () => {
    const el = $('.pane', ticket);
    if (!el || state.tab !== 'go' || !state.company) return;
    ticket.classList.toggle('moving', !!(state.trip?.moving || state.hop?.moving));
    const c = state.company,
      k = state.trip?.line && state.me ? remaining() : null,
      car = state.rideBy === 'car',
      o = state.hop?.options[state.hop.on],
      moving = car ? state.trip?.moving : state.hop?.moving,
      there = state.trip?.arrived,
      y = panel.querySelector('.ticket').scrollTop;
    el.innerHTML = `${state.me ? `<button class="shutway" data-g="close">${i('X')}${T('شيل الطريق')}</button>` : ''}${
      there
        ? `<div class="big">${T('وصلت')}</div>`
        : moving
          ? car
            ? k
              ? `<div class="turn">${i(ICON[k.next ? stepIcon(k.next) : 'flag'])}<div><b>${k.next ? far(k.next.metres) : ''}</b><span>${esc(k.next ? describeStep(k.next, LANG) : T('الوصول إلى الشركة'))}</span></div></div>`
              : ''
            : hopTurn()
          : `<div class="ends">
        <button data-g="me" class="${state.me?.live ? 'set' : ''}"><i class="dot"></i><span>${T('من')}</span><b>${state.me ? (state.me.live ? T('مكاني الحالي') : T('نقطة على الخريطة')) : T('استخدم مكاني (GPS)')}</b>${i('LocateFixed')}</button>
        <div><i class="dot end"></i><span>${T('إلى')}</span><b class="n">${esc(c.name)}</b></div></div>`
    }
      ${
        state.me && !there && !moving
          ? `<div class="ways">
          <button data-g="transit" aria-pressed="${!car}">${i('TrainFront')}<span>${T('مترو وباص')}</span><b>${state.hop?.options.length ? mins(state.hop.options[0].minutes) : T('مفيش')}</b></button>
          <button data-g="car" aria-pressed="${car}">${i('Car')}<span>${T('عربية')}</span><b>${k ? formatDuration(k.seconds, LANG) : state.trip?.busy ? '…' : T('؟')}</b></button></div>`
          : ''
      }
      <p class="say" role="status">${esc(state.locating || (car && state.trip?.error) || (car && k && !there ? `${T('فاضل {0}، ومن غير حساب الزحمة', far(k.metresLeft))}` : !car && state.me && state.hop && !o && !there ? (state.trip?.error ?? T('مفيش محطة مترو أو باص قريبة كفاية من المكانين')) : ''))}</p>
      ${
        !car && o && !there
          ? `${
              state.hop.options.length > 1 && !moving
                ? `<div class="opts">${state.hop.options
                    .map(
                      (q, x) =>
                        `<button data-o="${x}" aria-pressed="${x === state.hop.on}"><span>${
                          q.legs
                            .filter(l => l.ride)
                            .map(badge)
                            .join('') || i('Footprints') + T('مشي بس')
                        }</span><b>${mins(q.minutes)}</b></button>`,
                    )
                    .join('')}</div>`
                : ''
            }${legsHtml(o)}`
          : ''
      }
      ${there ? '' : moving ? `<button class="go stop" data-g="stop">${i('CircleStop')}${T('وقّف')}</button>` : state.me?.live && (car ? k : o) ? `<button class="go" data-g="start">${i('Navigation')}${T('يلا نتحرك')}</button>` : state.me ? '' : `<button class="go" data-g="me">${i('Route')}${T('هات الطريق من مكاني')}</button>`}
      <div class="two">
        <button data-g="map">${i('MapPinned')}${T('اختار نقطة')}</button><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${c.at[1]},${c.at[0]}&travelmode=${car ? 'driving' : 'transit'}">${i('Navigation')}${T('خرايط جوجل')}</a></div>
      ${!car && o ? `<p class="fine">${T('المحطات والمسارات من البيانات المفتوحة للهيئة الملكية لمدينة الرياض (2024 للباص). الدقايق تقديرية، فراجع مواعيد الباص على تطبيق درب.')}</p>` : ''}`;
    panel.querySelector('.ticket').scrollTop = y;
    el.onclick = async e => {
      const pickO = e.target.closest('[data-o]');
      if (pickO) {
        state.hop.on = +pickO.dataset.o;
        state.hop.leg = 0;
        goPane();
        return drawWay(true);
      }
      const g = e.target.closest('[data-g]')?.dataset.g;
      if (!g) return;
      if (g === 'me') {
        if (state.me && !state.me.live) state.me = null;
        const mine = state.turn;
        if (await locate()) {
          if (mine !== state.turn) {
            state.me = null;
            for (const s of ['me', 'area']) map.getSource(s).setData(fc([]));
            return;
          }
          state.hand++;
          sound.stop('fly');
          planTrip();
        }
      }
      if ((g === 'car' || g === 'transit') && g !== state.rideBy) {
        halt();
        state.rideBy = g;
        store('wtw-pro-ride', g);
        goPane();
        drawWay(true);
      }
      if (g === 'map') {
        halt();
        state.choosing = true;
        hint.textContent = T('دوس على الخريطة في المكان اللي هتتحرك منه');
        hint.hidden = false;
        root.classList.remove('tall');
        map.easeTo({ pitch: 0, zoom: Math.min(map.getZoom(), 13), duration: ms(700) });
      }
      if (g === 'stop') {
        halt();
        goPane();
      }
      if (g === 'close') leaveWay();
      if (g === 'start') {
        sound.play('go');
        follow();
      }
    };
  };

  const halt = () => {
    if (state.watch) navigator.geolocation.clearWatch(state.watch);
    state.watch = 0;
    state.lock?.release().catch(() => {});
    state.lock = null;
    if (state.trip) state.trip.moving = false;
    if (state.hop) state.hop.moving = false;
  };

  const follow = () => {
    const x = state.rideBy === 'car' ? state.trip : state.hop;
    x.moving = true;
    x.held = state.hand;
    if (state.hop) state.hop.leg = 0;
    navigator.wakeLock
      ?.request('screen')
      .then(x => (state.lock = x))
      .catch(() => {});
    goPane();
    onMove();
    state.watch = navigator.geolocation.watchPosition(
      ({ coords: g }) => {
        setPlace({ at: [g.longitude, g.latitude], accuracy: g.accuracy, live: true }, true);
        onMove();
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 1000 },
    );
  };

  const onMove = () => {
    if (!state.company) return;
    if (state.hop?.moving) {
      if (distanceBetween(state.me.at, state.company.at) < 45) {
        halt();
        sound.play('zaffa');
        state.trip = { ...state.trip, arrived: true };
        const p = map.project(state.company.at);
        fx.burst(p.x, p.y, [ACCENT, '#fff', '#2f7bff'], 60);
      } else {
        onHop();
        if (state.hop.off > 500 && Date.now() - state.planned > 10000) {
          state.planned = Date.now();
          state.hop.options = transit(state.me.at, state.company.at);
          state.hop.on = state.hop.leg = 0;
          if (!state.hop.options.length) halt();
          drawWay();
        }
      }
      if (state.hop.moving && state.hop.held === state.hand)
        map.easeTo({ center: state.me.at, zoom: 16, pitch: 45, duration: ms(900) });
      return goPane();
    }
    if (!state.trip?.moving) return;
    const k = remaining();
    if (distanceBetween(state.me.at, state.company.at) < 45 || (k.metresLeft < 22 && k.offset < 70)) {
      if (state.watch) navigator.geolocation.clearWatch(state.watch);
      state.watch = 0;
      state.trip.moving = false;
      state.trip.arrived = true;
      sound.play('zaffa');
      const p = map.project(state.company.at);
      fx.burst(p.x, p.y, [ACCENT, '#fff', '#2f7bff'], 60);
      return goPane();
    }
    if (k.offset > Math.max(70, state.me.accuracy * 1.5) && Date.now() - state.planned > 10000) planTrip();
    if (state.trip.held === state.hand)
      map.easeTo({ center: state.me.at, zoom: 17, pitch: 58, bearing: k.bearing, duration: ms(900) });
    const share = Math.min(0.9999, Math.max(0.0001, k.along / state.trip.line.length));
    for (const [id, col] of [
      ['way0', '#10140a'],
      ['way', ACCENT],
    ])
      map.setPaintProperty(id, 'line-gradient', ['step', ['line-progress'], 'rgba(255,255,255,.35)', share, col]);
    goPane();
  };
  return { goPane };
}
