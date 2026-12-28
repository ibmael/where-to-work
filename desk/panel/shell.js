/* The page itself: the map stage and the panel beside it, empty. */
import { cheerer } from '../cheer.js';
import { all, sectors } from '../companies.js';
import { $, esc, i } from '../dom.js';
import { LANG, RTL, T } from '../lang.js';
import { effects } from '../motion.js';
import { OWNER } from '../owner.js';

export function shell(app) {
  const { root, state, withJobs, withMail } = app;

  root.innerHTML = `<div class="stage">
    <div class="map"></div>
    <div class="tools">
    <button data-t="kind"></button>
    <div>
    <button data-t="in" aria-label="${T('تكبير')}">${i('Plus')}</button>
    <button data-t="out" aria-label="${T('تصغير')}">${i('Minus')}</button></div>
    <button data-t="tilt" aria-label="${T('مسطح أو مجسم')}">${i('Box')}</button>
    <button data-t="me" aria-label="${T('مكاني')}">${i('LocateFixed')}</button></div>
    <p class="hint" hidden></p></div>
  <aside class="panel">
    <button class="grip" aria-label="${T('كبّر أو صغّر اللوحة')}"></button>
    <header class="top">
    <button class="back" aria-label="${T('رجوع')}" hidden>${i(RTL ? 'ArrowRight' : 'ArrowLeft')}</button><strong>Where<em>To</em>Work</strong>
    <label class="find">${i('Search')}<input placeholder="${T('شركة أو مجال أو حي')}" aria-label="${T('بحث')}"></label>
    <button class="theme tongue" lang="${RTL ? 'en' : 'ar'}" aria-label="${RTL ? 'English' : 'العربية'}">${RTL ? 'EN' : 'ع'}</button>
    <button class="theme mute"></button>
    <button class="theme shade" aria-label="${T('فاتح أو غامق')}"></button></header>
    <div class="market">
    <div class="figures">
    <div><b data-n="${all.length}">0</b><span>${T('شركة في الرياض')}</span></div>
      <div><b data-n="${(OWNER ? withMail : withJobs).length}">0</b><span>${OWNER ? T('ليها إيميل') : T('ليها صفحة وظائف')}</span></div>
      <div><b class="mine">0</b><span>${OWNER ? T('بعتّ لها') : T('قدّمت لها')}</span></div></div>
      <div class="modes">${[
        ['all', T('الكل')],
        ['sent', T('قدّمت عليها')],
        ['unsent', T('ما قدّمتش عليها')],
        ['saved', T('شركاتي')],
      ]
        .map(([k, t]) => `<button data-mode="${k}" aria-pressed="${k === 'all'}">${t}</button>`)
        .join('')}<i class="ink"></i></div>
      <div class="fields">
          <button data-s="" aria-pressed="true">${T('كل المجالات')}</button>${sectors.map(s => `<button data-s="${s.slug}" aria-pressed="false">${esc(s.name[LANG])}</button>`).join('')}</div>
      <div class="cols"><span class="found"></span>${[['mail', T('ليها إيميل')], OWNER ? ['hr', T('توظيف')] : ['jobs', T('وظائف')]].map(([k, t]) => `<button class="also" data-also="${k}" aria-pressed="false">${t}</button>`).join('')}<button class="near">${i('LocateFixed')}${T('الأقرب ليّا')}</button></div>
        <div class="rows"></div>
      <div class="foot">
        <button class="many go" ${OWNER ? '' : 'hidden'}>${i('Send')}<span>${T('ابعت الـCV')}</span><b class="n0" hidden></b></button>
        <button class="follow">${i('Inbox')}<span>${T('الداشبورد')}</span><b class="n1" hidden></b></button></div></div>
    <div class="ticket" hidden></div><section class="post" hidden></section><section class="track" hidden></section></aside>`;

  const panel = $('.panel', root),
    market = $('.market', root),
    rowsEl = $('.rows', root),
    ticket = $('.ticket', root),
    post = $('.post', root),
    stage = $('.stage', root),
    fx = effects(stage),
    input = $('input', root),
    tools = $('.tools', root),
    hint = $('.hint', root);
  /** "Sent": the letter flies from the panel to the company's pin, when that is in sight. */
  const party = cheerer(root),
    cheer = c =>
      party(T('تم الإرسال'), T('رسالتك والـCV في الطريق لـ{0}', c.name), () => {
        if (state.company !== c) return null;
        const p = app.map.project(c.at),
          o = stage.getBoundingClientRect(),
          z = root.getBoundingClientRect();
        return p.x > 0 && p.y > 0 && p.x < o.width && p.y < o.height
          ? [p.x + o.left - z.left, p.y + o.top - z.top]
          : null;
      });
  return { panel, market, rowsEl, ticket, post, stage, fx, input, tools, hint, party, cheer };
}
