/* The visitor's place and the way to a company, by metro and bus or by car. */
import * as gl from '../lib/maplibre-gl.mjs';
import { $, phone } from '../dom.js';
import { fc, ft } from '../geo.js';
import { T } from '../lang.js';
import { calm, play } from '../motion.js';
import { sound } from '../sound.js';
import { circleAround, distanceBetween, locateOn, toLine } from '../trip-line.js';
import { ACCENT, ms } from './shared.js';

export function route(app) {
  const { drawList, fold, hint, map, points, root, state, transit } = app;
  /** Takes the route and the visitor's place off the map, and stops following them. */
  const leaveWay = () => {
    const had = !!state.me;
    stopTrip();
    state.turn++;
    sound.stop('fly');
    sound.stop('metro');
    sound.stop('horn');
    state.me = null;
    state.shut = true;
    for (const s of ['me', 'area']) map.getSource(s).setData(fc([]));
    if (root.dataset.near) {
      delete root.dataset.near;
      $('.near', root).setAttribute('aria-pressed', false);
    }
    fold();
    map.getSource('on').setData(points([state.company]));
    drawList(false);
    if (had) map.easeTo({ center: state.company.at, zoom: 16.8, pitch: 55, duration: ms(900) });
  };

  const setPlace = (fix, why) => {
    state.me = fix;
    map.getSource('me').setData(fc([ft({ type: 'Point', coordinates: fix.at })]));
    map
      .getSource('area')
      .setData(
        fc(fix.accuracy > 5 ? [ft({ type: 'Polygon', coordinates: [circleAround(fix.at, fix.accuracy)] })] : []),
      );
    if (!why) drawList(false);
  };

  const locate = () =>
    new Promise(ok => {
      if (state.me) return ok(true);
      state.locating = T('بندوّر على مكانك…');
      if (state.company) app.goPane();
      navigator.geolocation
        ? navigator.geolocation.getCurrentPosition(
            ({ coords: g }) => {
              state.locating = '';
              setPlace({ at: [g.longitude, g.latitude], accuracy: g.accuracy, live: true });
              sound.play('found');
              ok(true);
            },
            e => {
              sound.play('no');
              state.locating =
                e.code === 1
                  ? T('المتصفح رافض يدينا مكانك. اسمح له من إعدادات الموقع، أو اختار نقطة على الخريطة')
                  : T('معرفناش نحدد مكانك. اختار نقطة على الخريطة');
              if (state.company && state.tab === 'go') app.goPane();
              else {
                hint.textContent = state.locating;
                hint.hidden = false;
                setTimeout(() => (hint.hidden = true), 5000);
              }
              ok(false);
            },
            { enableHighAccuracy: true, timeout: 15000 },
          )
        : ok(false);
    });

  const stopTrip = () => {
    if (state.watch) navigator.geolocation.clearWatch(state.watch);
    state.watch = 0;
    state.lock?.release().catch(() => {});
    state.lock = null;
    state.trip = null;
    state.hop = null;
    state.choosing = false;
    hint.hidden = true;
    state.locating = '';
    for (const s of ['way', 'legs', 'hops']) map.getSource(s)?.setData(fc([]));
  };

  const frame = pts => {
    const b = new gl.LngLatBounds();
    pts.forEach(p => b.extend(p));
    map.fitBounds(b, {
      padding: phone() ? { top: 90, left: 50, right: 50, bottom: 40 } : { top: 90, left: 120, right: 70, bottom: 90 },
      pitch: 0,
      bearing: 0,
      duration: ms(1300),
      maxZoom: 16,
    });
  };

  const colourOf = l => l.ride?.c ?? '#fff',
    draws = { n: 0 };

  const drawWay = async fresh => {
    const id = ++draws.n,
      mine = () => id === draws.n;
    for (const s of ['way', 'legs', 'hops']) map.getSource(s).setData(fc([]));
    if (!state.me || !state.company) return;
    if (state.rideBy === 'car') {
      if (!state.trip?.line) return;
      map.getSource('way').setData(fc([ft({ type: 'LineString', coordinates: state.trip.line.points })]));
      if (fresh) {
        sound.play('horn');
        frame(state.trip.line.points);
        if (!calm) trace(1500);
      }
      return;
    }
    const o = state.hop?.options[state.hop.on];
    if (!o) return;
    const total = o.legs.reduce((t, l) => t + l.path.length, 0);
    if (fresh) {
      sound.play('metro');
      frame(o.legs.flatMap(l => l.path));
    }
    const part = t => {
      let left = Math.ceil(total * t);
      return fc(
        o.legs.flatMap(l => {
          const p = l.path.slice(0, Math.max(0, left));
          left -= l.path.length;
          return p.length > 1
            ? [ft({ type: 'LineString', coordinates: p }, { ride: !!l.ride, color: colourOf(l) })]
            : [];
        }),
      );
    };
    if (fresh && !calm) await play(1400, t => mine() && map.getSource('legs').setData(part(t)));
    if (!mine()) return;
    map.getSource('legs').setData(part(1));
    map
      .getSource('hops')
      .setData(
        fc(
          o.legs
            .filter(l => l.ride)
            .flatMap(l =>
              l.stopsAt.map((p, x) =>
                ft(
                  { type: 'Point', coordinates: p },
                  { color: colourOf(l), ...(x === 0 ? { name: l.from } : x === l.count ? { name: l.to } : {}) },
                ),
              ),
            ),
        ),
      );
  };

  const planTrip = async () => {
    const c = state.company,
      mine = state.turn,
      moving = state.trip?.moving;
    if (!state.me || !c) return;
    if (distanceBetween(state.me.at, c.at) > 300000) {
      state.trip = { error: T('إنت بعيد عن الرياض، فمش هنقدر نرسم طريق') };
      state.hop = { options: [], on: 0 };
      return app.goPane();
    }
    state.planned = Date.now();
    if (!moving) {
      state.hop = { options: transit(state.me.at, c.at), on: 0 };
      state.trip = { busy: true };
      app.goPane();
      if (state.rideBy === 'transit') drawWay(true);
    }
    try {
      const j = await (
        await fetch(
          `https://router.project-osrm.org/route/v1/driving/${state.me.at.map(x => (+x).toFixed(6))};${c.at}?overview=full&geometries=geojson&steps=true`,
        )
      ).json();
      if (mine !== state.turn || state.company !== c) return;
      const r = j.routes[0],
        line = toLine(r.geometry.coordinates),
        k = r.distance ? line.length / r.distance : 1;
      let at = 0;
      const steps = r.legs[0].steps.map(s => {
        const x = { at: at * k, type: s.maneuver.type, modifier: s.maneuver.modifier ?? '', road: s.name };
        at += s.distance;
        return x;
      });
      state.trip = { line, seconds: r.duration, steps, moving, held: state.trip?.held };
      if (state.rideBy === 'car') drawWay(!moving);
      app.goPane();
    } catch {
      if (mine === state.turn && !moving) {
        state.trip = { error: T('معرفناش نجيب طريق العربية دلوقتي. جرّب تاني') };
        app.goPane();
      }
    }
  };

  const trace = async time => {
    await play(time, t => {
      for (const [id, col] of [
        ['way0', '#10140a'],
        ['way', ACCENT],
      ])
        map.setPaintProperty(id, 'line-gradient', [
          'step',
          ['line-progress'],
          col,
          Math.max(0.0001, Math.min(0.9999, t)),
          'rgba(0,0,0,0)',
        ]);
    });
    for (const id of ['way0', 'way']) map.setPaintProperty(id, 'line-gradient', undefined);
  };

  const remaining = () => {
    const on = locateOn(state.trip.line, state.me.at),
      metresLeft = Math.max(0, state.trip.line.length - on.along),
      next = state.trip.steps.find(
        s => !['depart', 'new name', 'notification'].includes(s.type) && s.at > on.along + 8,
      );
    return {
      ...on,
      metresLeft,
      seconds: state.trip.line.length ? (state.trip.seconds * metresLeft) / state.trip.line.length : 0,
      next: next && { ...next, metres: next.at - on.along },
    };
  };
  return { leaveWay, setPlace, locate, stopTrip, colourOf, drawWay, planTrip, remaining };
}
