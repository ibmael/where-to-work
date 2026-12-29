/* The browser tab tells you what waits for you: a dot on its icon, the number in its title, and the time left to the next interview. */
import { T, LANG } from './lang.js';
const link = document.querySelector('link[rel=icon]'),
  plain = link.href,
  name = document.title;
const dotted = fetch(plain)
  .then(r => (r.ok ? r.text() : ''))
  .then(
    t =>
      t.includes('</svg>') &&
      'data:image/svg+xml,' +
        encodeURIComponent(
          t.replace(
            '</svg>',
            '<circle cx="49" cy="15" r="15" fill="#0f1214"/><circle cx="49" cy="15" r="11.500" fill="#ff4b3e"/></svg>',
          ),
        ),
  )
  .catch(() => '');

/** The deadline as the job search wrote it in the next step, such as "before 2026-12-29 22:33 Riyadh time". Without a clock time there is no countdown. */
export const deadline = text => {
  const m = (text ?? '').match(/(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d) Riyadh/);
  const at = m ? Date.parse(`${m[1]}T${m[2]}:00+03:00`) : NaN;
  return Number.isNaN(at) ? null : at;
};

/** The time of an interview: the one that was set for it, or the one in the words of the next step. */
export const meets = a => (a.meetsAt ? Date.parse(a.meetsAt) : deadline(a.nextStep));

const UNITS = {
  day: ['يوم', 'يومين', 'أيام'],
  hour: ['ساعة', 'ساعتين', 'ساعات'],
  minute: ['دقيقة', 'دقيقتين', 'دقايق'],
};
const amount = (n, unit) => {
  if (LANG !== 'ar') return `${n} ${unit}${n === 1 ? '' : 's'}`;
  const [one, two, few] = UNITS[unit];
  return n === 1 ? one : n === 2 ? two : `${n} ${n < 11 ? few : one}`;
};
/** Rounded down, so that it never promises time that is not there. Null after the deadline. */
export const left = (at, now = Date.now()) => {
  const min = Math.floor((at - now) / 6e4);
  if (at <= now) return null;
  if (min < 1) return T('فاضل أقل من دقيقة');
  return T(
    'فاضل {0}',
    min >= 2880
      ? amount(Math.floor(min / 1440), 'day')
      : min >= 60
        ? amount(Math.floor(min / 60), 'hour')
        : amount(min, 'minute'),
  );
};

/** How close the interview is: 0 far, then 1, 2 and 3 as three hours, one hour and a quarter of an hour are left. */
export const near = (next, now = Date.now()) => (next ? [180, 60, 15].filter(m => next.at - now <= m * 6e4).length : 0);

export const show = async (count, next) => {
  const time = next && left(next.at);
  const title = [count ? `(${count})` : '', time ? `${next.company}: ${time}` : '', time ? 'WhereToWork' : name].filter(
    Boolean,
  );
  document.title =
    (LANG === 'ar' ? '\u200f' : '') + (time ? `${title.slice(0, -1).join(' ')} | ${title.at(-1)}` : title.join(' '));
  for (const e of document.querySelectorAll('[data-left]')) {
    const t = left(+e.dataset.left);
    e.textContent = t ?? T('الميعاد فات');
  }
  const icon = (count && (await dotted)) || plain;
  if (link.href !== icon) link.href = icon;
};
