/* Where the visitor is in the app: the tab, the side of the company, and what they were doing before they had to sign in. */
import { flip } from '../../desk/saved.js';
import { tellSaved } from './account.js';
import { settings, keep } from './settings.js';
import { SITE } from './site.js';
import { store } from './store.js';
import { close, open } from './trip.js';

/** `shown` holds the companies that the list shows, so the map shows the same ones. `sent` is a letter that has just left. */
const box = store({
  tab: 'map',
  pane: 'way',
  wanted: null,
  shown: null,
  sent: null,
  opened: false,
  mailed: null,
  look: null,
  version: 0,
});
export const screen = box.state;
export const useScreen = box.use;

/** A notice was pressed: the applications open at what it was about. */
export const lookAt = look => box.set({ tab: 'work', look });
export const looked = () => box.set({ look: null });
export const goTo = tab => box.set({ tab });
export const showPane = pane => box.set({ pane });
export const show = shown => box.set({ shown });
export const setOpened = () => box.set({ opened: true });
export const pick = (slug, pane = 'way') => {
  box.set({ tab: 'map', pane, sent: null });
  open(slug);
};
export const back = () => {
  box.set({ sent: null });
  close();
};
/** Applying needs an account. The company is remembered, and it opens again after signing in. */
export const signInFor = slug => box.set({ tab: 'me', wanted: slug });
export const afterSignIn = () => {
  const { wanted } = screen;
  box.set({ wanted: null });
  if (wanted) pick(wanted, 'cv');
};
export const cheer = slug => box.set({ sent: slug });

export const isSaved = slug => settings.saved.includes(slug);
export const toggleSaved = slug => {
  keep(flip(settings, slug));
  box.set({ version: screen.version + 1 });
  tellSaved();
};
/** Letters that were opened in the mail app wait until the visitor says whether they left. Each company has its own. */
const others = p => settings.pending.filter(x => x.slug !== p?.slug || x.again !== p?.again),
  setPending = pending => {
    keep({ pending });
    box.set({ version: screen.version + 1 });
  };
export const wait = p => setPending([...others(p), p]);
export const unwait = p => setPending(others(p));

/** Which companies publish an email: the list from last time at once, and the new one when it comes. Null means we do not know. */
export async function readMailed() {
  if (settings.mailed.length) box.set({ mailed: new Set(settings.mailed) });
  try {
    const list = await (await fetch(`${SITE}/mailed.json`)).json();
    if (!Array.isArray(list)) return;
    keep({ mailed: list });
    box.set({ mailed: new Set(list) });
  } catch {
    // no network: the list from last time stays
  }
}
