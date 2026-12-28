/* Theme, language, sound and the switch between the photo and the street map. */
import { $, i } from '../dom.js';
import { T, swap } from '../lang.js';
import { calm } from '../motion.js';
import { sound } from '../sound.js';
import { store } from './shared.js';

export function controls(app) {
  const { map, names, root, state, tools } = app;

  const setAerial = on => {
    state.photoOn = on;
    for (const id of ['ground', 'aerial', ...names.map(l => l.id)])
      map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    $('[data-t=kind]', tools).innerHTML = i(on ? 'Map' : 'Satellite') + (on ? T('خريطة الشوارع') : T('صورة جوية'));
  };

  const theme = t => {
    root.dataset.theme = t;
    store('wtw-pro-theme', t);
    $('.shade', root).innerHTML = i(t === 'dark' ? 'Sun' : 'Moon');
  };

  theme(store('wtw-pro-theme') ?? 'dark');

  setAerial(true);

  $('.shade', root).onclick = () => {
    theme(root.dataset.theme === 'dark' ? 'light' : 'dark');
    sound.play(root.dataset.theme === 'dark' ? 'night' : 'day');
  };
  /** Changing the language keeps the place: the open company or the open view. */
  $('.tongue', root).onclick = async () => {
    sound.play('review');
    sessionStorage.setItem(
      'wtw-back',
      JSON.stringify({ slug: state.company?.slug, tab: state.tab, view: root.dataset.view, q: state.query }),
    );
    if (!calm)
      await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-in', fill: 'forwards' })
        .finished;
    swap();
  };

  const mute = $('.mute', root),
    loud = v => {
      mute.dataset.off = !v;
      mute.title = v ? T('اقفل الصوت') : T('الصوت مقفول. شغّله');
      mute.innerHTML = i(v ? 'Volume2' : 'VolumeX');
      mute.ariaLabel = v ? T('اقفل الصوت') : T('شغّل الصوت');
    };

  sound.changed = loud;

  loud(sound.on);

  mute.onclick = () => {
    sound.on = !sound.on;
    sound.wake();
    sound.play('sent');
  };

  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'])
    root.addEventListener(e, sound.wake, true);
  /** Plain switches. Moving between views, the trip and sending play their own sound where they happen. */
  const PRESS = [
    ['[data-mode],[data-tab],[data-l],[data-p=new],[data-p=hr]', 'tab', true],
    ['[data-s]', 'field', true],
    ['.tl,[data-go],[data-p=all],.grip,[data-g=map]', 'tab'],
    ['.near,.also', 'field'],
    ['.no', 'back'],
    ['[data-t=in]', 'zoomIn'],
    ['[data-t=out]', 'zoomOut'],
    ['[data-t=kind],[data-t=tilt]', 'map'],
    ['[data-q=stop],[data-g=stop]', 'stop'],
  ];

  root.addEventListener(
    'click',
    e => {
      const b = e.target.closest('button');
      if (!b) return;
      const hit = PRESS.find(([s]) => b.matches(s));
      if (hit && !(hit[2] && (b.ariaPressed === 'true' || b.ariaSelected === 'true'))) sound.play(hit[1]);
    },
    true,
  );
  return { setAerial };
}
