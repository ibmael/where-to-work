/* The moment after a letter leaves: it slides into an envelope, gets its seal, and flies to the company on the map.
   It never blocks the page, and with reduced motion it is a still card. */
import { esc, i } from './dom.js';
import { calm, effects, wait } from './motion.js';

export const cheerer = root => {
  let live = null;
  return async (title, line, target) => {
    live?.remove();
    const el = (live = document.createElement('div'));
    el.className = 'cheer';
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="flight" aria-hidden="true"><div class="mail"><i class="inside"></i><i class="sheet-in"><b></b><b></b><b></b></i><i class="front"></i><i class="flap"></i><i class="seal">${i('Check')}</i></div></div><p><strong>${esc(title)}</strong><span>${esc(line)}</span></p>`;
    root.append(el);
    const $ = s => el.querySelector(s),
      go = (s, frames, duration, easing = 'cubic-bezier(.16,1,.3,1)', delay = 0) =>
        $(s).animate(frames, { duration, easing, delay, fill: 'both' }),
      gone = () => live !== el;
    if (calm) {
      $('.sheet-in').style.opacity = 0;
      $('.flap').style.transform = 'rotateX(180deg)';
      await wait(2600);
      el.remove();
      return;
    }
    const fx = effects(el),
      colours = ['#d6f74c', '#ffffff', '#7fe0c3', '#ffb35c'];
    el.animate({ opacity: [0, 1] }, { duration: 220, fill: 'both' });
    go(
      '.mail',
      [
        { translate: '0 6rem', scale: 0.7, opacity: 0 },
        { translate: '0 0', scale: 1, opacity: 1 },
      ],
      520,
      'cubic-bezier(.2,1.4,.4,1)',
    );
    go(
      '.sheet-in',
      [
        { translate: '0 -8.5rem', opacity: 0 },
        { translate: '0 -6rem', opacity: 1, offset: 0.4 },
        { translate: '0 0', opacity: 1 },
      ],
      760,
      'cubic-bezier(.6,0,.2,1)',
      200,
    );
    $('.flap').animate(
      [
        { transform: 'rotateX(0)', zIndex: 0 },
        { transform: 'rotateX(90deg)', zIndex: 0, offset: 0.5 },
        { transform: 'rotateX(90deg)', zIndex: 4, offset: 0.501 },
        { transform: 'rotateX(180deg)', zIndex: 4 },
      ],
      { duration: 340, delay: 940, easing: 'ease-in-out', fill: 'both' },
    );
    go(
      '.seal',
      [
        { scale: 3, opacity: 0 },
        { scale: 1, opacity: 1 },
      ],
      260,
      'cubic-bezier(.5,0,.9,.4)',
      1240,
    );
    go(
      '.mail .front',
      [{ filter: 'brightness(1)' }, { filter: 'brightness(1.12)', offset: 0.3 }, { filter: 'brightness(1)' }],
      300,
      'ease',
      1480,
    );
    go(
      'p strong',
      [
        { translate: '0 1.6rem', scale: 0.8, opacity: 0 },
        { translate: '0 0', scale: 1, opacity: 1 },
      ],
      520,
      'cubic-bezier(.2,1.6,.4,1)',
      1420,
    );
    go('p span', { opacity: [0, 1] }, 400, 'ease', 1620);
    await wait(1480);
    if (gone()) return;
    const o = el.getBoundingClientRect(),
      w = o.width,
      h = o.height,
      m = $('.mail').getBoundingClientRect();
    fx.burst(m.left - o.left + m.width / 2, m.top - o.top + m.height / 2, colours, 46);
    fx.burst(w * 0.12, h * 0.8, colours, 26);
    fx.burst(w * 0.88, h * 0.8, colours, 26);
    await wait(1150);
    if (gone()) return;
    const to = target?.(),
      at = to ?? [w / 2, -120],
      x = at[0] - (m.left - o.left + m.width / 2),
      y = at[1] - (m.top - o.top + m.height / 2);
    $('p').animate({ opacity: [1, 0] }, { duration: 180, fill: 'both' });
    el.style.background = 'transparent';
    await go(
      '.flight',
      [
        { transform: 'translate(0,0) rotate(0) scale(1)' },
        {
          transform: `translate(${x * 0.25}px,${Math.min(0, y) * 0.3 - 90}px) rotate(${x > 0 ? 10 : -10}deg) scale(.8)`,
          offset: 0.4,
        },
        { transform: `translate(${x}px,${y}px) rotate(${x > 0 ? 24 : -24}deg) scale(.08)` },
      ],
      820,
      'cubic-bezier(.5,0,.7,.4)',
    ).finished;
    if (gone()) return;
    $('.flight').style.visibility = 'hidden';
    if (to) fx.burst(...to, colours, 34);
    await wait(1000);
    el.remove();
  };
};
