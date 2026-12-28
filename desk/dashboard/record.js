/* Reading one application: its state, its channel and its dates. */
import { T } from '../lang.js';

export const STATE = {
  Sent: T('مستني رد'),
  Applied: T('مستني رد'),
  Replied: T('ردّوا'),
  Interview: T('مقابلة'),
  Offer: T('عرض'),
  Rejected: T('رفض'),
  Bounced: T('ما وصلتش'),
  Drafted: T('لسه ما اتبعتش'),
  Skipped: T('اتشالت'),
};

/** Drafts and skipped roles are not applications yet. */
export const live = a => !['Drafted', 'Skipped'].includes(a.status),
  waits = a => ['Sent', 'Applied'].includes(a.status),
  answered = a => ['Replied', 'Interview', 'Offer', 'Rejected'].includes(a.status);
export const isMail = a => /email/i.test(a.source);
/** How it was sent, in the words of the dashboard. */
export const channelOf = a =>
  /email/i.test(a.source)
    ? T('إيميل مباشر')
    : /connect/i.test(a.source)
      ? T('رسايل LinkedIn')
      : /linkedin jobs/i.test(a.source)
        ? T('وظايف LinkedIn')
        : /ats|company site/i.test(a.source)
          ? T('موقع الشركة')
          : T('مصادر تانية');
/** How long ago a day was, counted from `today`. */
export const ago = (d, today) => {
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
};
