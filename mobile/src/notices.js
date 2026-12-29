/* What the phone will say later, also while the app is closed: before an interview, and when a company has been silent for a week. */
import { due, live, meets, riyadh } from '../../desk/application-record.js';

const HOUR = 36e5,
  /** Android keeps few alarms for one app, and the app plans again each time it opens. */
  MOST = 40;
const at = (day, clock) => Date.parse(`${day}T${clock}:00+03:00`);

/** `look` is where the app opens when the notice is pressed. */
export function noticesFor(applications, T, lang, now = Date.now()) {
  const list = [],
    silent = new Map();
  for (const a of applications.filter(live)) {
    const talk = a.status === 'Interview' && meets(a);
    if (talk) {
      const title = T('مقابلة مع {0}', a.company),
        body = riyadh.words(talk, lang),
        look = { tab: 'reply', id: a.id };
      list.push(
        { at: at(riyadh.day(talk - 24 * HOUR), '20:00'), title, body: `${T('بكرة')}: ${body}`, look },
        { at: talk - 2 * HOUR, title, body: `${T('فاضل ساعتين')}: ${body}`, look },
      );
    } else if (due(a, '9999-12-31')) silent.set(a.followUpOn, [...(silent.get(a.followUpOn) ?? []), a]);
  }
  for (const [day, those] of silent)
    list.push({
      at: at(day, '10:00'),
      title: those.length === 1 ? T('{0} لسه ما ردّوش', those[0].company) : T('{0} متابعة ميعادها جه', those.length),
      body: T('عدّى أسبوع من غير رد. افتحها وابعتلهم تذكير'),
      look: { tab: 'due', id: those.length === 1 ? those[0].id : null },
    });
  return list
    .filter(n => n.at > now)
    .sort((x, y) => x.at - y.at)
    .slice(0, MOST);
}
