/* Reading one application: its state, its channel and its dates. No page here, so the phone app shares it. */

/** Drafts and skipped roles are not applications yet. */
export const live = a => !['Drafted', 'Skipped'].includes(a.status),
  waits = a => ['Sent', 'Applied'].includes(a.status),
  answered = a => ['Replied', 'Interview', 'Offer', 'Rejected'].includes(a.status),
  isMail = a => /email/i.test(a.source),
  /** A week has passed and nobody answered. */
  due = (a, today) => waits(a) && !!a.followUpOn && a.followUpOn <= today;

/** How many letters and other applications left on each of the last 14 days. */
export const twoWeeks = (applications, today) =>
  Array.from({ length: 14 }, (_, x) =>
    new Date(new Date(today).getTime() - (13 - x) * 864e5).toISOString().slice(0, 10),
  ).map(d => {
    const of = applications.filter(a => a.sentOn === d),
      mail = of.filter(isMail).length;
    return { d, mail, other: of.length - mail };
  });

/** What each channel sent, and what came back from it. */
export const byChannel = (applications, channelOf) => {
  const by = new Map();
  for (const a of applications) {
    const k = by.get(channelOf(a)) ?? { sent: 0, back: 0, talk: 0 };
    k.sent++;
    if (answered(a)) k.back++;
    if (['Interview', 'Offer'].includes(a.status)) k.talk++;
    by.set(channelOf(a), k);
  }
  return [...by].sort((x, y) => y[1].sent - x[1].sent);
};

export const recordIn = T => ({
  STATE: {
    Sent: T('مستني رد'),
    Applied: T('مستني رد'),
    Replied: T('ردّوا'),
    Interview: T('مقابلة'),
    Offer: T('عرض'),
    Rejected: T('رفض'),
    Bounced: T('ما وصلتش'),
    Drafted: T('لسه ما اتبعتش'),
    Skipped: T('اتشالت'),
  },
  /** How it was sent, in the words of the dashboard. */
  channelOf: a =>
    isMail(a)
      ? T('إيميل مباشر')
      : /connect/i.test(a.source)
        ? T('رسايل LinkedIn')
        : /linkedin jobs/i.test(a.source)
          ? T('وظايف LinkedIn')
          : /ats|company site/i.test(a.source)
            ? T('موقع الشركة')
            : T('مصادر تانية'),
  /** How long ago a day was, counted from `today`. */
  ago: (d, today) => {
    const n = Math.round((new Date(today) - new Date(d)) / 864e5);
    return !d
      ? ''
      : n <= 0
        ? T('النهارده')
        : n === 1
          ? T('امبارح')
          : n === 2
            ? T('من يومين')
            : n < 11
              ? T('من {0} أيام', n)
              : T('من {0} يوم', n);
  },
});

/** Interviews are in Riyadh, so their time is read and written there, wherever the visitor's clock is. */
export const riyadh = {
  day: at => new Date(at + 108e5).toISOString().slice(0, 10),
  /** As a time field shows it: 2027-01-05T10:30 */
  field: at => new Date(at + 108e5).toISOString().slice(0, 16),
  from: field => new Date(`${field}:00+03:00`).toISOString(),
  words: (at, lang) =>
    new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Riyadh',
    }).format(at),
};

/** The deadline as the job search wrote it in the next step, such as "before 2026-12-29 22:33 Riyadh time". Without a clock time there is no countdown. */
export const deadline = text => {
  const m = (text ?? '').match(/(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d) Riyadh/);
  const at = m ? Date.parse(`${m[1]}T${m[2]}:00+03:00`) : NaN;
  return Number.isNaN(at) ? null : at;
};

/** The time of an interview: the one that was set for it, or the one in the words of the next step. */
export const meets = a => (a.meetsAt ? Date.parse(a.meetsAt) : deadline(a.nextStep));
