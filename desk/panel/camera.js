/* How the map travels to a company. */
import { $, phone } from '../dom.js';
import { fc, ft, metres } from '../geo.js';
import { RTL } from '../lang.js';
import { calm, play, wait } from '../motion.js';
import { sound } from '../sound.js';
import { ACCENT } from './shared.js';

export function camera(app) {
  const { fx, map, paint, past, points, root, stage, state } = app;
  const pads = () =>
    phone()
      ? { top: 0, left: 0, right: 0, bottom: stage.clientHeight * 0.52 }
      : { top: 0, bottom: 0, left: RTL ? 0 : 416, right: RTL ? 416 : 0 };

  map.setPadding(pads());

  new ResizeObserver(() => map.setPadding(pads())).observe(stage);

  const jump = async (c, mine) => {
    const far = metres(map.getCenter().toArray(), c.at),
      held = state.hand,
      ok = () => mine === state.turn && held === state.hand && !root.hidden;
    const go = async (o, time, rest = 0, easing = t => 1 - (1 - t) ** 5) => {
        if (!ok()) return false;
        map.easeTo({ ...o, duration: time, easing });
        await wait(time + rest);
        return ok();
      },
      el = $('.map', root),
      kick = () => el.animate([{ scale: 1.06 }, { scale: 1 }], { duration: 260, easing: 'cubic-bezier(.1,.9,.2,1)' });
    if (far > 1500) {
      const top = far > 9000 ? 11.3 : far > 4000 ? 12.2 : 13.2;
      kick();
      if (!(await go({ zoom: top, pitch: 0, bearing: 0 }, 380, 70))) return false;
      if (!(await go({ center: c.at }, 620, 30, t => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)))) return false;
      kick();
      if (!(await go({ zoom: (top + 16) / 2 }, 230, 60))) return false;
    }
    return go(
      { center: c.at, zoom: 16.8, pitch: 55, bearing: far > 1500 ? 30 : map.getBearing() + 40 },
      1000,
      0,
      t => 1 - (1 - t) ** 4,
    );
  };

  const land = async (c, mine) => {
    map.getSource('on').setData(fc([]));
    if (calm) map.jumpTo({ center: c.at, zoom: 16.8, pitch: 55 });
    else sound.play('fly');
    const there = calm || (await jump(c, mine));
    if (mine !== state.turn) return;
    sound.stop('fly');
    map.getSource('on').setData(points([c]));
    if (!there || calm) return;
    await play(
      280,
      t => {
        const y = [0, -420 * (1 - t)];
        paint('on', { 'icon-translate': y, 'text-translate': y });
      },
      t => t * t,
    );
    if (mine !== state.turn) return;
    sound.play(past(c) ? 'again' : 'land');
    const p = map.project(c.at);
    fx.burst(p.x, p.y, [ACCENT, '#fff', c.look[0]], 26);
    map.getSource('ring').setData(fc([ft({ type: 'Point', coordinates: c.at })]));
    play(850, t =>
      paint('ring', { 'circle-radius': 8 + 170 * t, 'circle-opacity': 0.25 * (1 - t), 'circle-stroke-opacity': 1 - t }),
    );
    await play(
      360,
      t => {
        const y = [0, -26 * Math.sin(Math.PI * t)];
        paint('on', { 'icon-translate': y, 'text-translate': y });
      },
      x => x,
    );
    paint('on', { 'icon-translate': [0, 0], 'text-translate': [0, 0] });
  };
  return { land };
}
