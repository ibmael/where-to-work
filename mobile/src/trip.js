/* The one trip of the app, joined to the phone and to the screens. It lives outside React, so it goes on when no screen is drawn. */
import { useSyncExternalStore } from 'react';
import data from '../../desk/snapshot.json';
import stops from '../../desk/transit.json';
import { readCompanies } from '../../desk/company-list.js';
import { network } from '../../desk/trip-transit.js';
import * as phone from './device.js';
import { createTrip } from './engine.js';
import { inLanguage } from './lang.js';
import { keep, settings } from './settings.js';

/** Everything that changes with the language, made when it is first needed. */
const made = {};
const now = () => {
  const { lang } = settings;
  return (made[lang] ??= { ...inLanguage(lang), ...readCompanies(data, lang) });
};
const routes = {};
// the search writes on the lines it is given, so each language has its own copy
const transit = () =>
  (routes[settings.lang] ??= network({ ...stops, lines: stops.lines.map(l => ({ ...l })) }, settings.lang));

/** What the screens show beside the trip itself. */
export const ui = { finding: false, why: '', warning: '', speaks: true, held: true };

let version = 0;
const listeners = new Set();
const redraw = () => {
  version++;
  for (const l of listeners) l();
};
const T = (...a) => now().T(...a);
const engine = createTrip({
  transit,
  words: () => now().words,
  T,
  say: (words, keep) => settings.voice && ui.speaks && phone.say(words, settings.lang, { keep }),
  buzz: phone.buzz,
  arrived,
  changed: () => {
    tellLockScreen();
    redraw();
  },
});
export const trip = engine;

function tellLockScreen() {
  if (!engine.state.moving) return;
  const g = engine.guide();
  if (!g) return;
  const { mins, clock } = now().words;
  phone.show(
    [g.big, g.metres === undefined && !g.ride ? '' : g.words]
      .filter(Boolean)
      .join(settings.lang === 'ar' ? '، ' : ', '),
    `${mins(g.minutes)}، ${T('توصل الشركة {0}', clock(g.minutes))}`.replace('،', settings.lang === 'ar' ? '،' : ','),
  );
}
/** A place older than this is asked for again, because the visitor has moved since. */
const OLD = 120_000;
let ended = 0;
/** The last words are read to the end before the phone is left alone. */
function arrived() {
  ended = Date.now();
  const { name } = engine.state.company;
  phone.show(T('وصلت'), name);
  if (settings.voice && ui.speaks)
    phone.say(T('وصلت'), settings.lang, { onEnd: () => !engine.state.moving && phone.rest() });
  else phone.rest();
}

export const open = slug => {
  if (engine.state.moving) return;
  const c = now().all.find(x => x.slug === slug);
  ui.why = ui.warning = '';
  engine.open(c);
  const { me } = engine.state;
  if (!me) return;
  if (me.live && Date.now() - me.when > OLD) {
    engine.leave();
    fromHere();
  } else engine.plan(me);
};
export const close = () => {
  ui.why = '';
  engine.open(null);
};
export const leave = () => {
  forgetPlace();
  engine.leave();
};
let search = 0;
/** The visitor chose something else while the phone was looking for its place. */
const forgetPlace = () => {
  search++;
  Object.assign(ui, { finding: false, why: '' });
};
export async function fromHere() {
  if (ui.finding) return;
  const mine = ++search;
  Object.assign(ui, { finding: true, why: '' });
  redraw();
  const { fix, why } = await phone.whereAmI().catch(() => ({ why: 'silent' }));
  if (mine !== search) return;
  Object.assign(ui, { finding: false, why: why ?? '' });
  if (!fix) return redraw();
  if (engine.state.company) await engine.plan(fix);
  else await engine.move(fix);
}
/** A start that the visitor chose on the map. It can be looked at, but not followed. */
export const fromPoint = at => {
  forgetPlace();
  return engine.plan({ at, accuracy: 0, live: false, facing: null });
};
let starting = false;
export async function start() {
  if (starting || engine.state.moving) return;
  starting = true;
  const { company } = engine.state;
  ui.warning = '';
  ui.held = true;
  ui.speaks = await phone.canSpeak(settings.lang);
  starting = false;
  // the visitor went back, or chose something else, while the voices were being read
  if (engine.state.company !== company || !engine.guide()) return redraw();
  engine.start();
  const followed = await phone.follow({
    car: engine.state.by === 'car',
    title: T('يلا نتحرك'),
    body: company.name,
    onMove: fix => (engine.state.moving || Date.now() - ended < 10_000 ? engine.move(fix) : phone.rest()),
  });
  if (!followed) return; // stopped while the phone was asking for permission
  const { background, notes } = followed;
  ui.warning = !background ? 'background' : !notes ? 'notes' : '';
  tellLockScreen();
  redraw();
}
export function stop() {
  engine.stop();
  phone.hush();
  phone.rest();
}
export const choose = by => {
  keep({ ride: by });
  engine.choose(by);
};
export const toggleVoice = () => {
  keep({ voice: !settings.voice });
  if (settings.voice) phone.say(T('الإرشاد الصوتي شغّال'), settings.lang);
  else phone.hush();
  redraw();
};
export const setHeld = held => {
  if (ui.held === held) return;
  ui.held = held;
  redraw();
};
export const swapLanguage = () => {
  if (engine.state.moving) return;
  keep({ lang: settings.lang === 'ar' ? 'en' : 'ar' });
  const { company, me } = engine.state;
  engine.open(company && now().all.find(c => c.slug === company.slug));
  if (company && me) engine.plan(me);
};
/** Called once, when the settings are read. A trip that a crash left behind is ended. */
export const begin = () => {
  engine.state.by = settings.ride;
  phone.rest();
};

/** Draws the component again whenever the trip changes, and gives it the language and the companies. */
export const useTrip = () => {
  useSyncExternalStore(
    l => (listeners.add(l), () => listeners.delete(l)),
    () => version,
  );
  return { ...now(), state: engine.state, settings };
};
