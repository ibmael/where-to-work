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
