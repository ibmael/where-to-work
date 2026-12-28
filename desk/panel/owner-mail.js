/* The owner sends one CV through the local API. */
import { API, contacts, letter, sender, sent } from '../contacts.js';
import { $, esc, i } from '../dom.js';
import { T } from '../lang.js';
import { sound } from '../sound.js';
import { store } from './shared.js';

export function ownerMail(app) {
  const { cheer, drawList, past, state, ticket, track } = app;

  const today = () =>
    Math.max(
      track.today(),
      Object.values(sent.all).filter(x => new Date(x.at).toDateString() === new Date().toDateString()).length,
    );

  const letterFor = (lang, c) => {
    const t = store('wtw-pro-letter')?.[lang] ?? {
        subject: letter[lang].subject,
        body: letter[lang].body('{company}'),
      },
      name = lang === 'en' ? c.en : c.ar;
    return { subject: t.subject.replaceAll('{company}', name), body: t.body.replaceAll('{company}', name) };
  };
  /** 200 means the email left. If its row could not be written, the page says so, because the tracker would miss it. */
  const sendOne = async (c, to, lang, words = letterFor(lang, c), again = false) => {
      const r = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, company: c.en, again, ...words }),
      }).catch(() => null);
      if (r?.status === 200) {
        sent.add(c.slug, to);
        if ((await r.json()).logged === false) unlogged.push(c.name);
        await track.refresh();
        drawList();
      }
      return r?.status ?? 0;
    },
    unlogged = [];

  const WHY = {
    0: T('مفيش رد من البرنامج. بصّ في Sent في Gmail قبل ما تعيد'),
    409: T('إيميلك لسه مش مربوط'),
    422: T('العنوان ده اتبعتله قبل كده'),
    502: T('سيرفر الإيميل رفض الرسالة'),
    400: T('العنوان أو الموضوع مش مظبوط'),
  };

  const fromLine = () =>
    sender?.ready
      ? `${T('من')} <bdi dir="ltr">${esc(sender.address)}</bdi>`
      : sender
        ? T('إيميلك لسه مش مربوط، فالإرسال مقفول')
        : T('الإرسال شغال على جهازك بس، والبرنامج مقفول دلوقتي');

  const cvPane = (c, l) => {
    const el = $('.pane', ticket),
      was = past(c);
    if (!l.length) {
      el.innerHTML = `<p class="none">${T('ما لقيناش إيميل منشور على موقعها الرسمي.{0}', contacts[c.slug]?.careers ? T(' قدّم من صفحة الوظائف اللي فوق.') : '')}</p>`;
      return;
    }
    let lang = 'en';
    el.innerHTML = `<form>
      <label>${T('إلى')}<select name="to">${l.map(x => `<option value="${esc(x.email)}">${esc(x.email)} (${x.hr ? T('توظيف') : T('عام')})</option>`).join('')}</select></label>
      <div class="langs">
      <button type="button" data-l="en" aria-pressed="true">English</button>
      <button type="button" data-l="ar" aria-pressed="false">${T('عربي')}</button></div>
      <input name="subject" required maxlength="200" dir="auto" aria-label="${T('الموضوع')}">
      <textarea name="body" required maxlength="5000" dir="auto" aria-label="${T('الرسالة')}"></textarea>
      <p class="say" role="status">${was ? `${T('اتواصلت معاهم قبل كده{0}', was.to ? ` ${T('على')} <bdi dir="ltr">${esc(was.to)}</bdi>` : '')}` : fromLine()}</p>
      <button class="go" ${sender?.ready ? '' : 'disabled'}>${i('Send')}${was ? T('ابعت تاني') : T('ابعت الـCV')}</button></form>`;
    const f = $('form', el),
      fill = () => {
        const t = letterFor(lang, c);
        f.subject.value = t.subject;
        f.body.value = t.body;
      };
    fill();
    el.onclick = e => {
      const b = e.target.closest('[data-l]');
      if (!b) return;
      lang = b.dataset.l;
      f.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === b));
      fill();
    };
    f.onsubmit = async e => {
      e.preventDefault();
      const b = $('.go', f),
        say = $('.say', f);
      if (b.disabled) return;
      b.disabled = true;
      say.textContent = T('بنبعت…');
      sound.play('cylinder');
      const code = await sendOne(c, f.to.value, lang, { subject: f.subject.value, body: f.body.value }, !!was);
      const scene = code !== 200 ? 'no' : 'delivered';
      sound.play(scene);
      if (code !== 200) {
        b.disabled = false;
        say.textContent = WHY[code] ?? WHY[0];
        return;
      }
      say.textContent = T('اتبعتت');
      cheer(c);
      if (state.company === c && state.tab === 'cv') cvPane(c, l);
    };
  };
  return { today, sendOne, unlogged, WHY, fromLine, cvPane };
}
