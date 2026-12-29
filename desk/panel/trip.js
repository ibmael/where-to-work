/* The panel for the way there: choosing it, and the directions while the visitor moves. */
import { $, esc, i } from '../dom.js';
import { fc } from '../geo.js';
import { LANG, T } from '../lang.js';
import { sound } from '../sound.js';
import { describeStep, formatDuration, stepIcon } from '../trip-directions.js';
import { minutesOf, tiny } from '../trip-progress.js';
import { ahead } from '../trip-roads.js';
import { voice } from '../voice.js';
import { ms, store } from './shared.js';
import { called, clock, far, mins, stopsWord } from './trip-words.js';

const ICON = {
  left: 'CornerUpLeft',
  right: 'CornerUpRight',
  back: 'Undo2',
  straight: 'ArrowUp',
  round: 'RotateCw',
  flag: 'Flag',
};

export function trip(app) {
  const {
    colourOf,
    drawWay,
    follow,
    hint,
    layOut,
    leaveWay,
    locate,
    map,
    panel,
    planTrip,
    remaining,
    root,
    state,
    ticket,
  } = app;

  const badge = l =>
    `<i class="bus" style="--l:${colourOf(l)}">${i(l.ride.k === 'm' ? 'TrainFront' : 'Bus')}${l.ride.n}</i>`;

  /** Every turn of one walk, folded until it is asked for or until the visitor is on it. */
  const turnsHtml = (l, open) => {
    const turns = l.road ? ahead(l.road.steps, -9).filter(s => s.type !== 'arrive') : [];
    if (!turns.length) return '';
    return `<details ${open ? 'open' : ''}><summary>${T('خطوات المشي')}</summary><ul>${turns
      .map(
        (s, k) =>
          `<li>${i(ICON[stepIcon(s)])}<span>${T('بعد {0}، {1}', far(s.at - (turns[k - 1]?.at ?? 0)), esc(describeStep(s, LANG)))}</span></li>`,
      )
      .join('')}</ul></details>`;
  };

  const legsHtml = (o, at = -1) =>
    `<ol class="legs">${o.legs
      .map((l, x) => {
        const now = x === at ? 'aria-current="step"' : '',
          done = x < at ? ' done' : '';
        return l.ride
          ? `<li class="ride${done}" ${now} style="--l:${colourOf(l)}"><i class="n9">${i(l.ride.k === 'm' ? 'TrainFront' : 'Bus')}</i>
        <div><b>${T('اركب {0}', esc(called(l)))}</b><span>${T('من {0}', esc(l.from))}</span><span>${T('اتجاه {0}، {1}، {2}', esc(l.toward), stopsWord(l.count), mins(l.minutes))}</span><b>${T('انزل في {0}', esc(l.to))}</b></div></li>`
          : tiny(l)
            ? ''
            : `<li class="${done}" ${now}><i class="n9">${i('Footprints')}</i>
        <div><b>${l.change ? T('بدّل، وامشي') : T('امشي')} ${mins(l.minutes)}</b><span>${T('{0} لحد {1}', far(l.walk), esc(l.end ? T('باب الشركة') : l.to))}</span>${turnsHtml(l, x === at)}</div></li>`;
      })
      .join('')}</ol>`;

  /** Draws only the parts that changed. A button that is replaced between the press and the release would never be clicked. */
  const fill = (el, parts) => {
    if (el.children.length !== parts.length || !el.firstElementChild?.matches('.part'))
      el.innerHTML = '<div class="part"></div>'.repeat(parts.length);
    parts.forEach((html, k) => {
      const part = el.children[k];
      if (part.html === html) return;
      part.html = html;
      part.innerHTML = html;
    });
  };

  const guideHtml = g =>
    g
      ? `<div class="turn">${i(g.icon ?? 'Flag')}<div><b>${esc(g.big ?? '')}</b><span>${esc(g.words ?? T('الوصول إلى الشركة'))}</span>${g.then ? `<small>${T('وبعدها {0}', esc(g.then))}</small>` : ''}</div></div>`
      : '';
  const leftHtml = g => {
    if (!g) return '';
    const where = [
      g.left === undefined ? '' : `${far(g.left)}${g.goal ? ` ${T('لحد {0}', esc(g.goal))}` : ''}`,
      g.street && T('إنت على {0}', esc(g.street)),
    ];
    return `<p class="left"><b>${mins(g.minutes)}</b><span>${T('توصل الشركة {0}', clock(g.minutes))}</span></p><p class="say">${where.filter(Boolean).join(T('، '))}</p>`;
  };
  const handsHtml = () => {
    const next = follow.onward(),
      speaks = voice.on && sound.on;
    return `<div class="hands">${next ? `<button data-g="next">${i('Check')}${next}</button>` : ''}<button class="stop" data-g="stop">${i('CircleStop')}${T('وقّف')}</button>${
      follow.away() ? `<button data-g="centre">${i('LocateFixed')}${T('ارجع لمكاني')}</button>` : ''
    }${
      voice.able
        ? `<button data-g="voice" aria-pressed="${speaks}">${i(speaks ? 'Volume2' : 'VolumeX')}${speaks ? T('الإرشاد الصوتي شغّال') : T('شغّل الإرشاد الصوتي')}</button>`
        : ''
    }${state.rideBy !== 'car' && state.hop.leg > 0 ? `<button data-g="prev">${i('Undo2')}${T('الخطوة اللي قبلها')}</button>` : ''}</div>${
      voice.able ? '' : `<p class="say">${T('الإرشاد الصوتي مش شغّال، لأن الجهاز ده مفيهوش صوت بالعربي.')}</p>`
    }`;
  };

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
      g = moving && !there ? follow.guide() : null,
      say = moving
        ? follow.quiet()
        : state.locating ||
          (car && state.trip?.error) ||
          (car && k && !there
            ? T('فاضل {0}، ومن غير حساب الزحمة', far(k.metresLeft))
            : !car && state.me && state.hop && !o && !there
              ? state.trip?.far
                ? state.trip.error
                : T('مفيش محطة مترو أو باص قريبة كفاية من المكانين')
              : '');
    fill(el, [
      state.me && !moving ? `<button class="shutway" data-g="close">${i('X')}${T('شيل الطريق')}</button>` : '',
      there
        ? `<div class="big">${T('وصلت')}</div>`
        : moving
          ? guideHtml(g)
          : `<div class="ends">
        <button data-g="me" class="${state.me?.live ? 'set' : ''}"><i class="dot"></i><span>${T('من')}</span><b>${state.me ? (state.me.live ? T('مكاني الحالي') : T('نقطة على الخريطة')) : T('استخدم مكاني (GPS)')}</b>${i('LocateFixed')}</button>
        <div><i class="dot end"></i><span>${T('إلى')}</span><b class="n">${esc(c.name)}</b></div></div>`,
      moving
        ? leftHtml(g)
        : state.me && !there
          ? `<div class="ways">
          <button data-g="transit" aria-pressed="${!car}">${i('TrainFront')}<span>${T('مترو وباص')}</span><b>${state.hop?.options.length ? mins(Math.min(...state.hop.options.map(q => minutesOf(q.legs)))) : T('مفيش')}</b></button>
          <button data-g="car" aria-pressed="${car}">${i('Car')}<span>${T('عربية')}</span><b>${k ? formatDuration(k.seconds, LANG) : state.trip?.busy ? '…' : T('؟')}</b></button></div>`
          : '',
      `<p class="say" role="status">${esc(say)}</p>`,
      moving ? handsHtml() : '',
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
                      }</span><b>${mins(minutesOf(q.legs))}</b></button>`,
                  )
                  .join('')}</div>`
              : ''
          }${legsHtml(o, moving ? state.hop.leg : -1)}`
        : '',
      there || moving
        ? ''
        : state.me?.live && (car ? k : o)
          ? `<button class="go" data-g="start">${i('Navigation')}${T('يلا نتحرك')}</button>`
          : state.me
            ? ''
            : `<button class="go" data-g="me">${i('Route')}${T('هات الطريق من مكاني')}</button>`,
      `<div class="two">
        <button data-g="map">${i('MapPinned')}${T('اختار نقطة')}</button><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${c.at[1]},${c.at[0]}&travelmode=${car ? 'driving' : 'transit'}">${i('Navigation')}${T('خرايط جوجل')}</a></div>
      ${!car && o ? `<p class="fine">${T('المحطات والمسارات من البيانات المفتوحة للهيئة الملكية لمدينة الرياض (2024 للباص). الدقايق تقديرية، فراجع مواعيد الباص على تطبيق درب.')} ${T('طرق المشي من OpenStreetMap عن طريق FOSSGIS.')}</p>` : ''}`,
    ]);
    el.onclick = pressed;
  };

  const pressed = async e => {
    const option = e.target.closest('[data-o]');
    if (option) {
      state.hop.on = +option.dataset.o;
      state.hop.leg = 0;
      goPane();
      return void layOut(true);
    }
    const g = e.target.closest('[data-g]')?.dataset.g;
    if (!g) return;
    if (g === 'me') {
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
      follow.halt();
      state.rideBy = g;
      store('wtw-pro-ride', g);
      goPane();
      g === 'car' ? drawWay(true) : layOut(true);
    }
    if (g === 'map') {
      follow.halt();
      state.choosing = true;
      goPane();
      hint.textContent = T('دوس على الخريطة في المكان اللي هتتحرك منه');
      hint.hidden = false;
      root.classList.remove('tall');
      map.easeTo({ pitch: 0, zoom: Math.min(map.getZoom(), 13), duration: ms(700) });
    }
    if (g === 'stop') {
      follow.halt();
      goPane();
    }
    if (g === 'close') leaveWay();
    if (g === 'start') {
      sound.play('go');
      panel.querySelector('.ticket').scrollTop = 0;
      follow.start();
    }
    if (g === 'centre') follow.centre();
    if (g === 'next') follow.step(1);
    if (g === 'prev') follow.step(-1);
    if (g === 'voice') {
      voice.on = !(voice.on && sound.on);
      if (voice.on && !sound.on) sound.on = true;
      if (voice.on) voice.say(T('الإرشاد الصوتي شغّال'));
      goPane();
    }
  };
  return { goPane };
}
