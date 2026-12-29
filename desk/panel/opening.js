/* The first moments: the splash lifts, the numbers count up, and the visitor goes back to where they were. */
import { forgotten } from '../account.js';
import { all, by } from '../companies.js';
import { T } from '../lang.js';
import { calm, play } from '../motion.js';
import { OWNER } from '../owner.js';
import { started, ready as titlesReady } from '../splash.js';
import { num } from './shared.js';

export async function opening(app) {
  const { drawList, input, map, moveInk, pick, refreshList, root, rowsEl, showView, start, state, withJobs, withMail } =
    app;

  showView('list');

  drawList(false);

  titlesReady(
    OWNER
      ? T('{0} شركة في الرياض، {1} منهم ليهم إيميل', num(all.length), num(withMail.length))
      : T('{0} شركة في الرياض، {1} منهم ليهم صفحة وظائف', num(all.length), num(withJobs.length)),
  );

  await started;

  root.classList.add('in');

  moveInk();

  document.fonts.ready.then(moveInk);

  addEventListener('resize', moveInk);

  root.querySelectorAll('[data-n]').forEach(b => {
    const n = +b.dataset.n;
    play(calm ? 0 : 1500, t => (b.textContent = num(Math.round(n * t))));
  });

  if (!calm) {
    rowsEl.classList.add('fresh');
    map.easeTo({ ...start, duration: 3400, easing: t => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2) });
  }

  const was = JSON.parse(sessionStorage.getItem('wtw-back') ?? 'null');

  sessionStorage.removeItem('wtw-back');

  if (was) {
    if (was.q) {
      input.value = was.q;
      state.query = was.q;
      refreshList();
    }
    if (by.has(was.slug)) pick(by.get(was.slug), was.tab);
    else if (was.view !== 'list') showView(was.view);
  } else if (forgotten && !OWNER) showView('track');
}
