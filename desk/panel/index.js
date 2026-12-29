/* One window over the real city: find a company, get there by metro, bus or car, and send the CV. */
import { all } from '../companies.js';
import { wave } from '../wave.js';
import { apply } from './apply.js';
import { camera } from './camera.js';
import { card } from './card.js';
import { cityMap } from './city-map.js';
import { context } from './context.js';
import { controls } from './controls.js';
import { follow } from './follow.js';
import { list } from './list.js';
import { opening } from './opening.js';
import { ownerMail } from './owner-mail.js';
import { ownerMailMany } from './owner-mail-many.js';
import { route } from './route.js';
import { store } from './shared.js';
import { shell } from './shell.js';
import { trip } from './trip.js';
import { views } from './views.js';

/** What changes while the panel is open. Everything that more than one part reads or writes is here, and nowhere else. */
const newState = () => ({
  // the list
  query: '',
  sector: '',
  mode: 'all',
  limit: 60,
  shown: all,
  // the open company: `turn` grows with each one, so that slow work for the last one knows it is late
  company: null,
  tab: 'go',
  turn: 0,
  /** The company to go back to after signing in, and what to record for it. */
  wanted: null,
  /** The visitor closed the way panel, so the next company opens without it. */
  shut: false,
  // the map: `hand` grows each time the visitor moves it, and the camera then stops moving by itself
  hand: 0,
  photoOn: true,
  // the way there
  me: null,
  choosing: false,
  locating: '',
  rideBy: store('wtw-pro-ride') ?? 'transit',
  trip: null,
  hop: null,
  planned: 0,
  watch: 0,
  lock: null,
  /** When the satellites last answered, and the clock that watches for their silence. */
  signal: null,
  beat: 0,
});

/** Each part takes what the parts before it gave, and adds its own. A part that needs a later one reaches it through `app` when it is called. */
export async function panel(root) {
  const app = { root, state: newState() };
  const add = part => Object.assign(app, part);
  add(await context());
  add(shell(app));
  add(await cityMap(app));
  add({ wave: wave({ m: app.map, before: 'n', paint: app.paint }) });
  for (const part of [controls, list, camera, card, apply, route, follow, trip, ownerMail, ownerMailMany, views])
    add(part(app));
  await opening(app);
}
