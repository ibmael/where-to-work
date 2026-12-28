/* What the dashboard looks like. Nothing here changes the record. */
import { deadline, left } from '../badge.js';
import { esc, i } from '../dom.js';
import { LANG, T } from '../lang.js';
import * as mine from '../mine.js';
import { OWNER } from '../owner.js';
import { num } from '../panel/shared.js';
import { STATE, ago, answered, channelOf, isMail, live, waits } from './record.js';

const link = t => (t ?? '').match(/https?:\/\/[^\s,)]+/)?.[0];
/** Which account this is: the address the visitor's CV goes out from. */
export const who = cvNote =>
  OWNER
    ? ''
    : `<div class="who">
      <div>${i('Mail')}<p><small>${T('بتقدّم بالإيميل ده')}</small><bdi dir="ltr">${esc(mine.account.email)}</bdi></p></div>
      <div>${i('Paperclip')}<p><small role="status">${esc(cvNote) || T('وبالـCV ده')}</small><a href="/api/cv" download><bdi>${esc(mine.account.cv)}</bdi></a></p>
      <label class="swap">${T('غيّره')}<input type="file" accept="application/pdf,.pdf" data-newcv aria-label="${T('غيّر الـCV')}"></label></div>
      <button data-me="leave">${T('اخرج')}</button></div>`;
export const erase = () =>
  `<div class="safe">
    <button class="erase" data-me="pass">${T('غيّر كلمة السر')}</button>
    <button class="erase" data-me="erase">${T('امسح حسابي')}</button></div>`;
const chip = a => `<u class="st ${a.status}">${STATE[a.status] ?? esc(a.status)}</u>`;
const extra = (
  a,
  note,
) => `<div class="more">${[a.reply && `<p><b>${T('الرد')}</b> ${esc(a.reply)}</p>`, a.nextStep && `<p><b>${T('الخطوة الجاية')}</b> ${esc(a.nextStep)}</p>`, a.notes && `<p class="n">${esc(a.notes)}</p>`, a.email && `<p><bdi dir="ltr">${esc(a.email)}</bdi></p>`].filter(Boolean).join('')}
    <div class="acts">${[
      ['Replied', T('ردّوا')],
      ['Interview', T('مقابلة')],
      ['Offer', T('عرض')],
      ['Rejected', T('رفض')],
    ]
      .filter(([k]) => k !== a.status)
      .map(([k, t]) => `<button data-set="${k}">${t}</button>`)
      .join(
        '',
      )}${!OWNER && !waits(a) ? `<button data-set="Applied">${T('لسه مستني رد')}</button>` : ''}${waits(a) && a.followUpOn ? `<button data-set="followed">${T('تابعت معاهم')}</button>` : ''}${link(a.notes) ? `<a target="_blank" rel="noopener" href="${esc(link(a.notes))}">${i('Globe')}${T('اللينك')}</a>` : ''}${a.slug ? `<button data-map="${a.slug}">${i('MapPinned')}${T('على الخريطة')}</button>` : ''}${OWNER ? '' : `<button data-drop="${a.id}">${i('X')}${T('امسح')}</button>`}</div>${note ? `<p class="say" role="status">${esc(note)}</p>` : ''}</div>`;
export const line = (a, { today, opened, note }) =>
  `<li class="${a.id === opened ? 'open' : ''}">
    <button class="tl" data-id="${a.id}" aria-expanded="${a.id === opened}"><span><b class="n">${esc(a.company)}</b><small class="n">${esc(a.subject || a.notes || a.person || '')}</small></span><small>${channelOf(a)}</small><small>${ago(a.sentOn, today)}</small>${chip(a)}</button>${a.id === opened ? extra(a, note) : ''}</li>`;
export const job = (p, today) =>
  `<li>
    <div class="tl"><span><b class="n">${esc(p.title)}</b><small class="n">${T('{0}، {1}', esc(p.company), esc(p.location))}</small>${p.flag ? `<small class="n flag">${esc(p.flag)}</small>` : ''}</span><small>${esc(p.source)}</small><small>${ago(p.foundOn, today)}</small>${/^https?:/.test(p.url) ? `<a class="st Interview" target="_blank" rel="noopener" href="${esc(p.url)}">${p.decision === 'apply' ? T('قدّم') : T('شوفها')}</a>` : ''}</div>${
      p.slug
        ? `<div class="acts">
      <button data-map="${p.slug}">${i('MapPinned')}${T('على الخريطة')}</button></div>`
        : ''
    }</li>`;
/** Two weeks of sending, a column for each day. */
const chart = (a, today) => {
  const list = Array.from({ length: 14 }, (_, x) =>
      new Date(new Date(today).getTime() - (13 - x) * 864e5).toISOString().slice(0, 10),
    ).map(d => {
      const of = a.filter(x => x.sentOn === d),
        mail = of.filter(isMail).length;
      return { d, mail, other: of.length - mail };
    }),
    top = Math.max(1, ...list.map(x => x.mail + x.other)),
    h = v => (v ? `max(3px, ${(v / top) * 100}%)` : '0'),
    day = d =>
      new Date(d).toLocaleDateString(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      });
  return `<figure class="days"><figcaption><b>${T('بعتنا إيه في آخر 14 يوم')}</b><span><i class="s1"></i>${T('إيميل')}</span><span><i class="s2"></i>${T('تقديم ورسايل')}</span></figcaption>
    <div class="plot" role="list">${list
      .map((x, k) => {
        const all = x.mail + x.other;
        return `<div class="day" role="listitem" tabindex="0" aria-label="${T('{0}: {1} إيميل، {2} تقديم ورسايل', day(x.d), x.mail, x.other)}">
          <div class="col">${all ? `<em>${all}</em>` : ''}${x.other ? `<i class="s2" style="height:${h(x.other)}"></i>` : ''}${x.mail ? `<i class="s1" style="height:${h(x.mail)}"></i>` : ''}</div><small>${k % 3 === 1 ? day(x.d) : ''}</small>
          <p class="tip"><b>${day(x.d)}</b>${T('{0} إيميل', x.mail)}<br>${T('{0} تقديم ورسايل', x.other)}</p></div>`;
      })
      .join('')}</div></figure>`;
};
const person = (a, today) =>
  `<li>
    <button data-go="all" data-id="${a.id}"><span><b class="n">${esc(a.company)}</b><small class="n">${isMail(a) && a.email ? `<bdi dir="ltr">${esc(a.email)}</bdi>` : channelOf(a)}</small></span><small>${ago(a.repliedOn || a.sentOn, today)}</small>${chip(a)}</button></li>`;
const summary = (a, today) => {
  const mail = a.filter(isMail).sort((x, y) => y.sentOn.localeCompare(x.sentOn)),
    back = a
      .filter(answered)
      .sort((x, y) => (y.repliedOn || y.sentOn).localeCompare(x.repliedOn || x.sentOn))
      .sort((x, y) => (y.status !== 'Rejected') - (x.status !== 'Rejected')),
    byMail = back.filter(isMail).length;
  return `<div class="dash">${chart(a, today)}<div class="duo">
    <section>
    <h2>${T('بعتنا لهم إيميل')} <b>${num(mail.length)}</b></h2>
    <ul>${mail
      .slice(0, 40)
      .map(a => person(a, today))
      .join('')}</ul>${mail.length > 40 ? `<button class="rest" data-tab="mail">${T('كلهم')}</button>` : ''}</section>
      <section>
      <h2>${T('ردّوا علينا')} <b>${num(back.length)}</b></h2>${byMail || !OWNER ? '' : `<p class="fine">${T('كل الردود جت من التقديم على الوظايف. الإيميلات لسه محدش رد عليها.')}</p>`}<ul>${back.map(a => person(a, today)).join('')}</ul></section></div></div>`;
};

/** The whole dashboard: the numbers, the tabs, and what waits for an answer today. */
export const page = ({ data, due: later, tab, tabs, cvNote }) => {
  const a = data.applications.filter(live),
    n = f => a.filter(f).length,
    talks = data.applications.filter(x => ['Interview', 'Offer'].includes(x.status)),
    drafts = data.applications.filter(x => x.status === 'Drafted'),
    ready = data.positions.filter(p => p.decision === 'apply');
  const by = new Map();
  for (const x of a) {
    const k = by.get(channelOf(x)) ?? { sent: 0, back: 0, talk: 0 };
    k.sent++;
    if (answered(x)) k.back++;
    if (['Interview', 'Offer'].includes(x.status)) k.talk++;
    by.set(channelOf(x), k);
  }
  return `${who(cvNote)}<div class="sheet">
    <div class="sum">
    <div><b>${num(n(isMail))}</b><span>${T('إيميل اتبعت')}</span></div>
    <div><b>${num(a.length - n(isMail))}</b><span>${T('تقديم ورسايل')}</span></div>
    <div><b>${num(n(waits))}</b><span>${T('مستنيين رد')}</span></div>
    <div><b>${n(answered)}</b><span>${T(
      'ردّوا، منهم {0} رفض',
      n(x => x.status === 'Rejected'),
    )}</span></div><div class="hot"><b>${talks.length}</b><span>${T('مقابلات')}</span></div></div>
        <div class="bar">${Object.entries(tabs)
          .filter(([k, [, f]]) => k !== 'bounce' || data.applications.some(f))
          .map(
            ([k, [t, f]]) =>
              `<button data-tab="${k}" aria-pressed="${k === tab}">${t}${k === 'dash' ? '' : ` <i>${f ? data.applications.filter(f).length : data.positions.length}</i>`}</button>`,
          )
          .join(
            '',
          )}</div>${tab === 'dash' ? summary(a, data.today) + (OWNER ? '' : erase()) : '<ul class="tls"></ul>'}</div>
      <div class="paper today"><h2>${T('محتاجك دلوقتي')}</h2>
        ${talks.map(x => `<button class="need urgent" data-go="reply" data-id="${x.id}"><b class="n">${esc(x.company)}</b>${deadline(x.nextStep) ? `<strong data-left="${deadline(x.nextStep)}">${left(deadline(x.nextStep)) ?? T('الميعاد فات')}</strong>` : ''}<span class="n">${esc(x.nextStep || x.reply || (x.status === 'Offer' ? T('جالك عرض، ردّ عليهم') : T('جهّز للمقابلة')))}</span></button>`).join('')}
        ${ready.length ? `<button class="need" data-go="jobs"><b>${T('{0} وظيفة مستنياك تقدّم', ready.length)}</b><span>${T('الإيجنت اختارها، وناقصها خطوة منك زي تسجيل دخول')}</span></button>` : ''}
        ${later.length ? `<button class="need" data-go="due"><b>${later.length === 1 ? T('متابعة واحدة ميعادها جه') : T('{0} متابعة ميعادها جه', later.length)}</b><span>${OWNER ? T('قول لإيجنت الشغل: Follow-ups، وهيجهّز الردود') : T('عدّى أسبوع. كلّمهم تاني وسجّل إنك تابعت')}</span></button>` : ''}
        ${drafts.map(x => `<div class="need"><b class="n">${esc(x.company)}</b><span class="n">${esc(x.nextStep || x.notes)}</span></div>`).join('')}
        <h2>${T('الرد بييجي منين')}</h2>
          <table>
          <tr><th>${T('القناة')}</th><th>${T('بعتّ')}</th><th>${T('ردّوا')}</th><th>${T('مقابلات')}</th></tr>${[...by]
            .sort((x, y) => y[1].sent - x[1].sent)
            .map(([k, v]) => `<tr><td>${k}</td><td>${v.sent}</td><td>${v.back}</td><td>${v.talk}</td></tr>`)
            .join('')}</table>
        <p class="fine">${OWNER ? T('الأرقام من ملف التراكر بتاع إيجنت الشغل. الردود الجديدة بتظهر لما الإيجنت يراجع Gmail، أو لما تسجّلها بنفسك من هنا.') : T('الأرقام دي بتاعتك إنت ومحفوظة في حسابك.')}</p></div>`;
};
