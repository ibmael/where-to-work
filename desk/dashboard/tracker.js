/* What you applied to, who answered, and what waits for you today. The record is the job search folder; nothing is kept here. */
import { T } from '../lang.js';
import { OWNER } from '../owner.js';
import * as mine from '../mine.js';
import { host, free, placer } from '../place.js';
import { gate, WHY } from '../account.js';
import { STATE, ago, answered, due as isDue, isMail, live, meets, riyadh, waits } from './record.js';
import { erase, job, line, page, who } from './view.js';
import { all, by, domain, hasSite } from '../companies.js';
import { API, mails } from '../contacts.js';
import { $ } from '../dom.js';
import { sound } from '../sound.js';
import { sure } from '../confirm.js';

export const sureToDrop = name =>
  sure({
    title: T('تمسح التقديم ده؟'),
    words: T('تقديمك على {0} هيتشال من الداشبورد، ومش هيرجع.', `\u2068${name}\u2069`),
    yes: T('امسح'),
    bad: true,
  });

export async function tracker() {
  const play = sound.play;
  const url = API.replace(/applications$/, 'job-search');
  let data = null,
    was = new Map(),
    open = new Map(),
    sentTo = new Set(),
    hosts = new Set();
  const place = placer(
    all.map(c => ({
      slug: c.slug,
      ar: c.ar,
      en: c.en,
      emails: mails(c).map(m => m.email),
      domain: hasSite(c) ? domain(c) : '',
    })),
  );
  /** With `keep`, a failed read leaves the last good record in place. */
  const refresh = async keep => {
    const got = API
      ? await fetch(url)
          .then(r => (r.status === 200 ? r.json() : null))
          .catch(() => null)
      : await mine.read();
    if (!got && keep && mine.account.email === undefined) return;
    data = got;
    was = new Map();
    open = new Map();
    if (!data) return;
    for (const a of data.applications) {
      a.slug ??= place(a);
      if (a.slug && !['Drafted', 'Skipped'].includes(a.status)) was.set(a.slug, a);
    }
    for (const p of data.positions) {
      p.slug = place(p);
      if (p.slug) open.set(p.slug, [...(open.get(p.slug) ?? []), p]);
    }
    sentTo = new Set(data.contacted.map(e => e.toLowerCase()));
    hosts = new Set([...sentTo].map(host).filter(h => !free(h)));
  };
  await refresh();

  const due = () => data.applications.filter(a => isDue(a, data.today));
  const TABS = {
    dash: [T('الملخص')],
    all: [T('الكل'), live],
    wait: [T('مستني رد'), waits],
    reply: [T('ردّوا'), answered],
    mail: [T('إيميلات'), a => live(a) && isMail(a)],
    due: [T('متابعة'), a => isDue(a, data.today)],
    bounce: [T('ما وصلتش'), a => a.status === 'Bounced'],
    jobs: [T('وظايف مفتوحة')],
  };
  if (!OWNER) delete TABS.jobs;
  let tab = 'dash',
    q = '',
    limit = 60,
    opened = null,
    note = '',
    el = null,
    toMap = () => {},
    entered = () => {},
    reason = () => '',
    cvNote = '';
  const enter = gate({ entered: () => entered(), reason: () => reason() });
  const hit = t => !q || t.toLowerCase().includes(q.toLowerCase());
  const rows = () =>
    tab === 'jobs'
      ? data.positions.filter(p => hit(`${p.title} ${p.company} ${p.flag}`)).map(p => job(p, data.today))
      : data.applications
          .filter(
            a =>
              TABS[tab][1](a) &&
              hit(
                `${a.company} ${by.get(a.slug)?.en ?? ''} ${by.get(a.slug)?.ar ?? ''} ${a.person} ${a.email} ${a.subject} ${a.notes}`,
              ),
          )
          .sort((a, b) => (b.repliedOn || b.sentOn).localeCompare(a.repliedOn || a.sentOn))
          .map(a => line(a, { today: data.today, opened, note }));
  const list = () => {
    const box = $('.tls', el);
    // there is no list on the summary, before the first application, or while a form is open
    if (tab === 'dash' || !box) return;
    const l = rows();
    box.innerHTML = l.slice(0, limit).join('') || `<li class="none">${T('مفيش حاجة هنا')}</li>`;
  };
  /** With `again` the page was only read again, so a form that is being filled in stays as it is. */
  const draw = (node, again) => {
    el = node;
    const out = !OWNER && (enter.busy || (!data && mine.account.email === null)),
      noCv = !OWNER && !!data && !mine.account.cv;
    el.closest('#m').classList.toggle('out', out || noCv);
    if (out || noCv) {
      if (!again || !$('form.gate', el)) (out ? enter.draw : enter.missing)(el);
      return;
    }
    el.onchange = async e => {
      if (!e.target.matches('[data-newcv]') || !e.target.files[0]) return;
      $('.who small[role]', el).textContent = T('بنرفع الـCV…');
      const no = await mine.putCv(e.target.files[0]);
      play(no ? 'no' : 'sent');
      cvNote = no ? (WHY[no] ?? T('ما اترفعش. جرّب تاني')) : T('الـCV الجديد اتحفظ');
      await refresh(true);
      draw(el);
      cvNote = '';
    };
    if (!OWNER && !data) {
      el.innerHTML = `<div class="sheet">
        <h1>${T('الحسابات مش بترد')}</h1>
        <p class="none">${T('الخريطة شغّالة عادي. الداشبورد محتاجة اتصال، جرّب كمان شوية.')}</p>
        <button class="go" data-me="retry">${T('جرّب تاني')}</button></div>`;
      return;
    }
    if (!data) {
      el.innerHTML = `<div class="sheet">
        <h1>${T('المتابعة مش مربوطة')}</h1>
        <p class="none">${T('شغّل الصفحة من scripts/start-desk.ps1 عشان تقرا فولدر البحث عن شغل.')}</p></div>`;
      return;
    }
    if (!OWNER && !data.applications.length) {
      el.innerHTML = `${who(cvNote)}<div class="sheet">
        <h1>${T('لسه ما سجّلتش تقديم')}</h1>
        <p class="none">${T('افتح أي شركة قدّمت لها واضغط «قدّم». هتلاقي هنا مين مستني رد ومين رد عليك، وإمتى تتابع معاهم.')}</p>${erase()}</div>`;
      return;
    }
    el.innerHTML = page({ data, due: due(), tab, tabs: TABS, cvNote });
    if (tab === 'dash') return;
    list();
    $('.tls', el).onscroll = e => {
      const t = e.target;
      if (t.scrollTop + t.clientHeight > t.scrollHeight - 300 && limit < rows().length) {
        limit += 60;
        list();
      }
    };
  };
  const again = () => {
    const y = $('.tls', el)?.scrollTop ?? 0;
    draw(el);
    $('.tls', el) && ($('.tls', el).scrollTop = y);
  };
  const click = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.me === 'pass' || b.dataset.me === 'folio') {
      b.dataset.me === 'pass' ? enter.change() : enter.folio();
      play('tab');
      draw(el);
      return $('.gate input:not([hidden])', el).focus();
    }
    if (b.dataset.me) {
      const what = b.dataset.me;
      if (
        what === 'erase' &&
        !(await sure({
          title: T('تمسح حسابك؟'),
          words: T(
            'حساب {0} هيتمسح، ومعاه الـCV وكل تقديماتك ({1}). مش هيرجعوا.',
            `\u2068${mine.account.email}\u2069`,
            data?.applications.length ?? 0,
          ),
          yes: T('امسح حسابي'),
          bad: true,
        }))
      )
        return;
      b.disabled = true;
      if (what !== 'retry' && !(await (what === 'leave' ? mine.leave() : mine.erase()))) {
        b.disabled = false;
        b.textContent = T('ما نفعش. جرّب تاني');
        play('no');
        return;
      }
      play(what === 'retry' ? 'again' : 'unsave');
      tab = 'dash';
      opened = null;
      await refresh();
      return draw(el);
    }
    if (!data || b.closest('form') || (!mine.account.cv && !OWNER)) return;
    if (b.dataset.drop) {
      if (!(await sureToDrop(data.applications.find(a => a.id === b.dataset.drop)?.company ?? ''))) return;
      b.disabled = true;
      const gone = await mine.drop(b.dataset.drop);
      play(gone ? 'unsave' : 'no');
      note = gone ? '' : T('ما اتمسحتش. جرّب تاني');
      if (gone) opened = null;
      await refresh();
      return draw(el);
    }
    if (b.dataset.map) return toMap(by.get(b.dataset.map));
    if (b.dataset.tab || b.dataset.go) {
      tab = b.dataset.tab ?? b.dataset.go;
      limit = 60;
      note = '';
      opened = b.dataset.id ?? null;
      if (opened) limit = Math.max(60, rows().findIndex(x => x.includes(`data-id="${opened}"`)) + 20);
      draw(el);
      const seen = $('.tls .open', el);
      return seen
        ? seen.scrollIntoView({ block: 'nearest' })
        : b.dataset.go && matchMedia('(max-width:760px)').matches && $('.bar', el)?.scrollIntoView({ block: 'start' });
    }
    if (b.dataset.id) {
      opened = opened === b.dataset.id ? null : b.dataset.id;
      note = '';
      return again();
    }
    if (b.dataset.set) {
      const a = data.applications.find(x => x.id === opened),
        at = data.applications.indexOf(a),
        done = b.dataset.set === 'followed',
        time = b.dataset.set === 'meets' ? $('[data-meets]', el).value : null;
      if (time === '') return $('[data-meets]', el).focus();
      b.disabled = true;
      const r = !API
        ? {
            status: (await mine.change(
              a.id,
              time
                ? { meetsAt: riyadh.from(time) }
                : b.dataset.set === 'unmeet'
                  ? { meetsAt: '' }
                  : { status: b.dataset.set, followedUp: done },
            ))
              ? 204
              : 0,
          }
        : await fetch(`${url}/applications/${a.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: done ? a.status : b.dataset.set, followedUp: done }),
          }).catch(() => null);
      note =
        r?.status === 204
          ? OWNER
            ? T('اتسجّلت في التراكر')
            : T('اتسجّلت')
          : r?.status === 423
            ? T('ملف التراكر مفتوح في برنامج تاني. اقفله وجرّب')
            : r?.status === 409
              ? T('السطر اتغيّر من مكان تاني، جبنا آخر نسخة. جرّب تاني')
              : T('ما اتسجّلتش، البرنامج مش بيرد');
      play(
        r?.status !== 204
          ? 'no'
          : done
            ? 'sent'
            : ({ Rejected: 'reject', Bounced: 'reject', Replied: 'sent', Applied: 'unsave', unmeet: 'unsave' }[
                b.dataset.set
              ] ?? 'interview'),
      );
      await refresh();
      if (r?.status === 204) {
        opened = data.applications[at]?.id ?? null;
        if (!TABS[tab][1]?.(data.applications[at]))
          tab = data.applications[at]?.status === 'Bounced' ? 'bounce' : 'all';
      } else opened = null;
      again();
    }
  };
  return {
    get linked() {
      return !!data;
    },
    refresh,
    draw,
    click,
    state: STATE,
    ago: d => ago(d, data.today),
    search: t => {
      q = t;
      limit = 60;
      if (!data || !el) return;
      if (q && tab === 'dash') {
        tab = 'all';
        draw(el);
      } else list();
    },
    onMap: f => (toMap = f),
    onEnter: (f, why) => {
      entered = f;
      reason = why;
    },
    was: slug => was.get(slug),
    /** The dashboard opens on the application to this company. */
    aim: slug => {
      tab = 'all';
      note = '';
      opened = was.get(slug)?.id ?? null;
      limit = Math.max(60, data.applications.length);
    },
    open: slug => open.get(slug) ?? [],
    count: () => (data ? data.applications.filter(live).length : null),
    urgent: () =>
      data
        ? data.applications.filter(a => a.status === 'Interview').length +
          due().length +
          data.positions.filter(p => p.decision === 'apply').length
        : 0,
    /** The nearest interview whose time has not passed. */
    next: () =>
      (data?.applications ?? [])
        .filter(a => a.status === 'Interview')
        .map(a => ({ company: a.company.replace(/\s*\(.*?\)/g, ''), at: meets(a) }))
        .filter(x => x.at > Date.now())
        .sort((a, b) => a.at - b.at)[0],
    knows: email => sentTo.has(email.toLowerCase()) || hosts.has(host(email)),
    today: () => (data ? data.applications.filter(a => a.sentOn === data.today && /email/i.test(a.source)).length : 0),
  };
}
