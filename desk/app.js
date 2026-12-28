import { LANG } from './lang.js';
import { failed } from './splash.js';
import * as gl from './lib/maplibre-gl.mjs';
import icons from './icons.js';
import { draw as building } from './marker.js';
import { OWNER } from './owner.js';
import pro from './pro.js';
gl.setWorkerUrl(new URL('lib/maplibre-gl-worker.mjs', location.href).href);
const $ = (s, r = document) => r.querySelector(s), calm = matchMedia('(prefers-reduced-motion:reduce)').matches || location.search.includes('calm');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
document.querySelectorAll('[data-i]').forEach(e => (e.innerHTML = icons[e.dataset.i]));
const LOOK = { technology: ['#2355c9', 'Cpu'], 'real-estate': ['#0b6b4c', 'Building2'], construction: ['#c2570c', 'HardHat'], finance: ['#6d3bb3', 'Landmark'], business: ['#0d7490', 'Briefcase'], industry: ['#80680f', 'Factory'], consumer: ['#b3245c', 'ShoppingBag'] };
const data = await (await fetch('snapshot.json')).json();
const cat = new Map(data.categories.map(c => [c.slug, c]));
const norm = s => s.normalize('NFD').replace(/[\p{Mn}ـ]/gu, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
const all = data.companies.map(c => {
  const own = cat.get(c.category.slug), sector = own?.parentSlug ?? own?.slug;
  return { slug: c.slug, name: c.name[LANG] || c.name.en || c.name.ar, ar: c.name.ar || c.name.en, en: c.name.en || c.name.ar, about: [c.category.name[LANG], c.district.name[LANG]].filter(Boolean).join(LANG === 'ar' ? '، ' : ', '), at: [c.longitude, c.latitude], web: c.websiteUrl, sector, look: LOOK[sector] ?? LOOK.business,
    text: norm([c.name.ar, c.name.en, c.category.name.ar, c.category.name.en, cat.get(sector)?.name.ar, c.district.name.ar, c.district.name.en].join(' ')) };
});
const by = new Map(all.map(c => [c.slug, c]));
const sectors = data.categories.filter(c => !c.parentSlug && c.companyCount);
const match = (q, s) => { const w = norm(q).split(' ').filter(Boolean); return all.filter(c => (!s || c.sector === s) && w.every(x => c.text.includes(x))); };
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer';
const photo = ([x, y], m = 110) => { const dy = m / 111320, dx = dy * 1.5 / Math.cos(y * Math.PI / 180); return `${ESRI}/export?bbox=${x - dx},${y - dy},${x + dx},${y + dy}&bboxSR=4326&imageSR=3857&size=660,440&format=jpg&f=image`; };
const pic = c => `<span class="photo" style="background-image:url('${photo(c.at)}')"></span>`;
const hasSite = c => /^https?:/.test(c.web ?? '');
const domain = c => new URL(c.web).hostname.replace(/^www\./, '');
const acts = c => `<div class="acts"><a class="go" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${c.at[1]},${c.at[0]}">${i('Navigation')}كيف أصل؟</a>${hasSite(c) ? `<a class="go site" target="_blank" rel="noopener" aria-label="الموقع الإلكتروني: ${esc(domain(c))}" href="${esc(c.web)}">${i('Globe')}<bdi dir="ltr">${esc(domain(c))}</bdi></a>` : `<a class="go site" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(c.name + ' الرياض')}">${i('Search')}دوّر على موقعها</a>`}</div>`;
const i = n => `<i aria-hidden="true">${icons[n]}</i>`;
const geo = list => ({ type: 'FeatureCollection', features: list.map(c => ({ type: 'Feature', properties: { slug: c.slug, name: c.name, color: c.look[0], icon: c.look[1] }, geometry: { type: 'Point', coordinates: c.at } })) });
const aerial = { type: 'raster', tiles: [`${ESRI}/tile/{z}/{y}/{x}`], tileSize: 256, maxzoom: 19, attribution: 'Imagery: Esri, Vantor, Earthstar Geographics, and the GIS User Community' };
const base = async s => { const j = await (await fetch('https://tiles.openfreemap.org/styles/' + s)).json(); for (const l of j.layers) if (l.layout?.['text-field'] && /name/.test(JSON.stringify(l.layout['text-field']))) l.layout['text-field'] = ['coalesce', ['get', 'name:' + LANG], ...(LANG === 'en' ? [['get', 'name:latin']] : []), ['get', 'name']]; return j; };
const phone = () => innerWidth <= 760;
const make = (el, style, o = {}) => { const m = new gl.Map({ container: el, style, center: [46.6745, 24.7], zoom: 13, attributionControl: false, maxPitch: 0, dragRotate: false, ...o }); m.touchZoomRotate.disableRotation(); return m; };
const ready = m => new Promise(r => m.once('load', r));
const chips = (el, pick) => { let now = ''; el.innerHTML = sectors.map(s => `<button aria-pressed="false" data-s="${s.slug}" style="--c:${LOOK[s.slug]?.[0]}">${el.closest('#b') ? i(LOOK[s.slug]?.[1] ?? 'Briefcase') : ''}${esc(s.name.ar)}</button>`).join(''); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; now = now === b.dataset.s ? '' : b.dataset.s; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.s === now)); pick(now); }; };
const hoverName = (m, layer) => { const el = document.createElement('div'); el.className = 'hover'; const mk = new gl.Marker({ element: el, anchor: 'bottom', offset: [0, -20] }); m.on('mousemove', layer, e => { m.getCanvas().style.cursor = 'pointer'; const c = by.get(e.features[0].properties.slug); el.textContent = c.name; mk.setLngLat(c.at).addTo(m); }); m.on('mouseleave', layer, () => { m.getCanvas().style.cursor = ''; mk.remove(); }); };

/** Recolours the quiet street map. */
const tint = async o => { const st = await base('positron'); st.layers = st.layers.filter(l => !/shield|subtle|dashline|railway|label_country|label_state/.test(l.id));
  for (const l of st.layers) { const p = (l.paint ??= {}); const id = l.id;
    if (id === 'background') p['background-color'] = o.land; else if (/^(park|landcover_wood)$/.test(id)) p['fill-color'] = o.park; else if (id === 'water') p['fill-color'] = o.water; else if (id === 'landuse_residential') p['fill-color'] = o.land; else if (id === 'building') { p['fill-color'] = o.block; p['fill-outline-color'] = o.edge; } else if (/casing/.test(id)) p['line-color'] = o.edge; else if (/highway|road/.test(id) && l.type === 'line') p['line-color'] = o.road; else if (l.type === 'symbol') { p['text-color'] = o.text; p['text-halo-color'] = o.land; } }
  return st; };
const metres = ([a, b], [c, d]) => Math.hypot((a - c) * 111320 * Math.cos(b * Math.PI / 180), (b - d) * 111320);
const disc = ([x, y], m) => ({ type: 'Polygon', coordinates: [Array.from({ length: 65 }, (_, k) => { const t = k / 32 * Math.PI; return [x + m * Math.cos(t) / (111320 * Math.cos(y * Math.PI / 180)), y + m * Math.sin(t) / 111320]; })] });
const fc = f => ({ type: 'FeatureCollection', features: f }), ft = (geometry, properties = {}) => ({ type: 'Feature', geometry, properties });
const ms = n => (calm ? 0 : n);

/* 4: the metro is the menu. */
const WALK = 800;

/* 5: how long is the drive from home? */
const BANDS = [[10, '#0f9d6c'], [20, '#e0a800'], [30, '#f0702c'], [999, '#c2304f']];

/* 6: a wall of real photographs, one for each district. */

/* 7 to 9: the layout of the site as it is today, on three other maps. */
const saved = new Set();
/** Runs `step` with an eased 0 to 1 for `time` ms. */
const play = (time, step, ease = t => 1 - (1 - t) ** 3) => new Promise(done => { if (!time) { step(1); return done(); } const from = performance.now(); const tick = at => { const t = Math.min(1, Math.max(0, (at - from) / time)); step(ease(t)); t < 1 ? requestAnimationFrame(tick) : done(); }; requestAnimationFrame(tick); });
/** One photograph becomes the next one while the panel around it changes. */
const morph = (change, from) => { if (calm || !document.startViewTransition || document.hidden) return void change(); if (from) from.style.viewTransitionName = 'pic'; let to; const vt = document.startViewTransition(() => { if (from) from.style.viewTransitionName = ''; to = change(); if (to) to.style.viewTransitionName = 'pic'; }); vt.ready.catch(() => {}); vt.finished.finally(() => { if (to) to.style.viewTransitionName = ''; }); };
const wait = n => new Promise(r => setTimeout(r, n));
/** Sparks and the opening number, drawn above one design. */
const effects = root => { const cv = document.createElement('canvas'); cv.className = 'fx'; root.append(cv); const g = cv.getContext('2d'); let bits = [], last = 0;
  const tick = at => { const dt = Math.min(.04, (at - last) / 1000); last = at; g.clearRect(0, 0, cv.width, cv.height); const d = devicePixelRatio; bits = bits.filter(b => (b.life -= dt) > 0);
    for (const b of bits) { b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.spin * dt; g.save(); g.scale(d, d); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = Math.min(1, b.life * 3); g.fillStyle = b.c; g.beginPath(); g.moveTo(-b.s, b.s * .7); g.lineTo(b.s, b.s * .5); g.lineTo(b.s * .2, -b.s); g.fill(); g.restore(); }
    if (bits.length) requestAnimationFrame(tick); };
  return {
    burst(x, y, colours, n) { if (calm) return; const idle = !bits.length; if (idle) { cv.width = root.clientWidth * devicePixelRatio; cv.height = root.clientHeight * devicePixelRatio; }
      for (let k = 0; k < n; k++) { const a = -Math.PI * (.08 + .84 * Math.random()), v = 260 + 520 * Math.random(); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: a, spin: 14 * (Math.random() - .5), s: 4 + 8 * Math.random(), c: colours[k % colours.length], life: .55 + .5 * Math.random() }); }
      if (idle) { last = performance.now(); requestAnimationFrame(tick); } },
    /** A paper plane that loops once on its way. */
    async plane([x0, y0], [x1, y1]) { const el = document.createElement('div'); el.className = 'plane'; el.innerHTML = i('Send'); root.append(el); const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 170; let px = x0, py = y0;
      await play(1250, t => { const u = 1 - t, loop = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - .3) / .4))), a = 2 * Math.PI * Math.min(1, Math.max(0, (t - .3) / .4)); const x = u * u * x0 + 2 * u * t * cx + t * t * x1 + 70 * loop * Math.sin(a), y = u * u * y0 + 2 * u * t * cy + t * t * y1 + 70 * loop * (Math.cos(a) - 1); const r = Math.atan2(y - py, x - px) + Math.PI / 4; px = x; py = y; el.style.transform = `translate(${x}px,${y}px) rotate(${r}rad) scale(${1.5 - .7 * t})`; }, t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2); el.remove(); },
    async count(n, target) { const el = document.createElement('div'); el.className = 'count-up'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<b>0</b><span>شركة في الرياض</span>'; root.append(el); const b = el.firstChild; await play(1500, t => (b.textContent = Math.round(n * t))); await wait(250);
      const to = target(); if (to?.isConnected) { const p = b.getBoundingClientRect(), q = to.getBoundingClientRect(); el.lastChild.animate({ opacity: [1, 0] }, { duration: 200, fill: 'forwards' }); await b.animate([{ translate: '0 0', scale: 1 }, { translate: `${q.left + q.width / 2 - p.left - p.width / 2}px ${q.top + q.height / 2 - p.top - p.height / 2}px`, scale: q.height / p.height }], { duration: 650, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).finished; to.animate([{ scale: 1.5, color: '#0b6b4c' }, { scale: 1 }], { duration: 400, easing: 'cubic-bezier(.2,1.6,.4,1)' }); } el.remove(); },
  }; };
/* Published company mailboxes, the owner's letter, and the owner's own mailbox behind the local API. Visitors get the careers pages only. */
const letter = OWNER ? (await import('./letter.js').catch(() => import('./letter.example.js'))).letter : null;
const contacts = await fetch(OWNER ? 'contacts.json' : 'careers.json').then(r => r.json()).catch(() => ({})), API = OWNER ? 'http://localhost:5080/api/v1/applications' : '';
const pages = await fetch('linkedin.json').then(r => r.json()).catch(() => ({}));
/** Which companies published an email. Visitors are told only that there is one; unknown means the page says nothing about it. */
const mailed = OWNER ? null : await fetch('mailed.json').then(r => r.json()).then(l => new Set(l)).catch(() => null);
const mailOf = c => (OWNER ? mails(c).length > 0 : mailed?.has(c.slug));
const mails = c => [...(contacts[c.slug]?.hr ?? []).map(m => ({ ...m, hr: true })), ...(contacts[c.slug]?.general ?? [])];
const sender = OWNER && await fetch(API + '/sender').then(r => (r.ok ? r.json() : null)).catch(() => null);
const sent = { all: JSON.parse(localStorage.getItem('wtw-sent') ?? '{}'), add(slug, to) { this.all[slug] = { to, at: new Date().toISOString() }; localStorage.setItem('wtw-sent', JSON.stringify(this.all)); } };
const mailRows = c => { const l = mails(c), jobs = contacts[c.slug]?.careers; return `<div class="mails">${l.map(m => `<a href="mailto:${esc(m.email)}">${i(m.hr ? 'BriefcaseBusiness' : 'Mail')}<bdi dir="ltr">${esc(m.email)}</bdi><small>${m.hr ? 'توظيف' : 'عام'}</small></a>`).join('') || '<p>مفيش إيميل منشور على موقعها</p>'}${jobs && /^https?:/.test(jobs) ? `<a target="_blank" rel="noopener" href="${esc(jobs)}">${i('Globe')}صفحة الوظائف</a>` : ''}</div>`; };

const designs = {
  /* 1: only the real photograph. The cards are whatever is under the camera. */
  async a(root) {
    const lib = await base('liberty');
    const names = lib.layers.filter(l => /^(highway-name-(major|minor)|label_(other|village|town))$/.test(l.id)).map(l => ({ ...l, paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(0,0,0,.75)', 'text-halo-width': 1.4 } }));
    const m = make($('.map', root), { version: 8, glyphs: lib.glyphs, sprite: lib.sprite, sources: { aerial, openmaptiles: lib.sources.openmaptiles }, layers: [{ id: 'aerial', type: 'raster', source: 'aerial' }, ...names] }, { center: [46.6406, 24.7628], zoom: 15.6 });
    m.addControl(new gl.AttributionControl({ compact: false }), 'bottom-right');
    await ready(m);
    let list = all, on = null, sector = ''; const input = $('input', root), cards = $('.cards', root);
    m.addSource('p', { type: 'geojson', data: geo(all) });
    m.addLayer({ id: 'p', type: 'circle', source: 'p', paint: { 'circle-color': '#ffd24a', 'circle-stroke-color': '#fff', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3, 15, 8], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 15, 3] } });
    const label = document.createElement('div'); label.className = 'pinname'; const mk = new gl.Marker({ element: label, anchor: 'bottom', offset: [0, -14] });
    const draw = () => {
      const b = m.getBounds(), mid = m.getCenter(), far = c => (c.at[0] - mid.lng) ** 2 + (c.at[1] - mid.lat) ** 2;
      const seen = list.filter(c => b.contains(c.at)).sort((x, y) => far(x) - far(y));
      if (on && seen.includes(on)) seen.unshift(...seen.splice(seen.indexOf(on), 1));
      $('.count', root).textContent = seen.length ? `${seen.length} شركة في الصورة اللي قدامك` : 'مفيش شركات هنا، حرّك الصورة أو صغّرها';
      cards.innerHTML = seen.slice(0, 24).map(c => c === on ? `<div class="card on">${pic(c)}<div><h3 class="n">${esc(c.name)}</h3><p>${esc(c.about)}</p>${acts(c)}</div></div>` : `<button class="card" data-c="${c.slug}">${pic(c)}<div><h3 class="n">${esc(c.name)}</h3><p>${esc(c.about)}</p></div></button>`).join('');
      cards.scrollTo({ left: 0 });
    };
    const pick = c => { on = c; label.textContent = c.name; mk.setLngLat(c.at).addTo(m); m.flyTo({ center: c.at, zoom: 18.2, padding: { bottom: phone() ? 230 : 250, top: 60, left: 0, right: 0 }, duration: calm ? 0 : 2600 }); };
    const filter = fit => { list = match(input.value, sector); m.getSource('p').setData(geo(list)); on = null; mk.remove(); if (fit && list.length) { const b = new gl.LngLatBounds(); list.forEach(c => b.extend(c.at)); m.fitBounds(b, { padding: { top: 110, bottom: 280, left: 60, right: 60 }, maxZoom: 16.5, duration: calm ? 0 : 1800 }); } draw(); };
    m.on('moveend', draw); m.on('click', 'p', e => pick(by.get(e.features[0].properties.slug))); hoverName(m, 'p');
    cards.onclick = e => { const b = e.target.closest('[data-c]'); if (b) pick(by.get(b.dataset.c)); };
    chips($('.chips', root), s => { sector = s; filter(true); }); input.onchange = () => filter(true); draw();
    return { maps: [m], pick };
  },
  /* 2: a familiar street map with every street named. */
  async b(root) {
    const st = await base('liberty'); st.layers = st.layers.filter(l => !/building-3d|poi_r(7|20)|shield/.test(l.id)); for (const l of st.layers) if (l.id === 'building') { delete l.maxzoom; l.paint = { 'fill-color': '#ebe8e1', 'fill-outline-color': '#dedad0' }; }
    const m = make($('.map', root), st, { center: [46.672, 24.702], zoom: 13.6 });
    m.addControl(new gl.AttributionControl({ compact: false, customAttribution: 'Photos: Esri, Vantor' }), 'bottom-left'); m.addControl(new gl.NavigationControl({ showCompass: false }), 'bottom-left');
    await ready(m); m.setPadding(phone() ? { top: 0, right: 0, left: 0, bottom: 330 } : { top: 60, bottom: 0, left: 0, right: 370 });
    await Promise.all(Object.values(LOOK).map(([c, n]) => new Promise(r => { const im = new Image(), svg = icons[n].replace('<svg', '<svg x="17" y="17" width="34" height="34"').replace(/currentColor/g, '#fff'); im.onload = () => { m.hasImage(n) || m.addImage(n, im, { pixelRatio: 2 }); r(); }; im.onerror = r; im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="68" height="68"><circle cx="34" cy="34" r="31" fill="${c}" stroke="#fff" stroke-width="5"/>${svg}</svg>`); })));
    m.addSource('p', { type: 'geojson', data: geo(all) });
    m.addLayer({ id: 'p', type: 'symbol', source: 'p', layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.32, 13, 0.62, 16, 1], 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 14.6, ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.3], 'text-optional': true, 'text-max-width': 9 }, paint: { 'text-color': ['get', 'color'], 'text-halo-color': '#fff', 'text-halo-width': 1.8 } });
    const body = $('.body', root), input = $('input', root); let sector = '', list = all;
    const pin = new gl.Marker({ color: '#d93a2b', scale: 1.25 });
    const rows = () => { pin.remove(); body.innerHTML = list.slice(0, 50).map(c => `<button class="row" data-c="${c.slug}">${pic(c)}<span><b class="n">${esc(c.name)}</b><small>${esc(c.about)}</small></span></button>`).join('') || '<p style="padding:1rem">مفيش شركة بالاسم ده</p>'; };
    const pick = c => { body.innerHTML = `<div class="detail"><button class="back">${i('ArrowRight')}كل الشركات</button>${pic(c)}<h2 class="n">${esc(c.name)}</h2><p>${esc(c.about)}</p>${acts(c)}</div>`; body.scrollTop = 0; $('.back', body).onclick = rows; pin.setLngLat(c.at).addTo(m); m.flyTo({ center: c.at, zoom: 16.4, duration: calm ? 0 : 1800 }); };
    const filter = () => { list = match(input.value, sector); m.getSource('p').setData(geo(list)); rows(); };
    body.onclick = e => { const b = e.target.closest('[data-c]'); if (b) pick(by.get(b.dataset.c)); };
    m.on('click', 'p', e => pick(by.get(e.features[0].properties.slug))); hoverName(m, 'p'); chips($('.chips', root), s => { sector = s; filter(); }); input.oninput = filter; rows();
    return { maps: [m], pick };
  },
  /* 3: a quiet drawn map, and a lens that shows the real city under it. */
  async c(root) {
    const st = await base('positron'); st.layers = st.layers.filter(l => !/shield|subtle|dashline/.test(l.id));
    for (const l of st.layers) { const p = (l.paint ??= {}); const set = (k, v) => (p[k] = v);
      if (l.id === 'background') set('background-color', '#f6f1e7'); else if (l.id === 'park' || l.id === 'landcover_wood') set('fill-color', '#cfe5d8'), set('fill-opacity', .8); else if (l.id === 'water') set('fill-color', '#bcdde0'); else if (l.id === 'landuse_residential') set('fill-color', '#f1eadc'); else if (l.id === 'building') set('fill-color', '#e8dfcd'), set('fill-outline-color', '#ddd1ba'); else if (/casing/.test(l.id)) set('line-color', '#e2d6bf'); else if (/highway|road/.test(l.id) && l.type === 'line') set('line-color', '#fffdf8'); else if (l.type === 'symbol') set('text-color', '#8a7c69'), set('text-halo-color', '#f6f1e7'); }
    const [el, elR] = root.querySelectorAll('.map'), view = { center: [46.6715, 24.7055], zoom: 14.2 };
    const m = make(el, st, view), r = make(elR, { version: 8, sources: { aerial }, layers: [{ id: 'aerial', type: 'raster', source: 'aerial' }] }, { ...view, interactive: false });
    m.addControl(new gl.AttributionControl({ compact: false, customAttribution: aerial.attribution }), 'bottom-left');
    await Promise.all([ready(m), ready(r)]);
    const pad = phone() ? { top: 190, bottom: 170, left: 0, right: 0 } : { top: 0, bottom: 90, left: 0, right: 400 }; m.setPadding(pad);
    for (const [x, id] of [[m, '#1f7a61'], [r, '#ffffff']]) { x.addSource('p', { type: 'geojson', data: geo(all) }); x.addLayer({ id: 'p', type: 'circle', source: 'p', paint: { 'circle-color': id, 'circle-stroke-color': x === m ? '#fffdf8' : '#1f7a61', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 2.5, 15, 6.5], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 15, 3] } }); }
    const sync = () => r.jumpTo({ center: m.getCenter(), zoom: m.getZoom(), padding: m.getPadding() }); m.on('move', sync); sync();
    const ring = $('.ring', root), tag = $('.tag', root), index = $('.index', root), input = $('input', root); let on = null, list = all;
    const big = () => phone() ? 135 : Math.min(235, el.clientHeight * .31), small = () => phone() ? 105 : 165;
    const mid = () => ({ x: (el.clientWidth - pad.right) / 2, y: pad.top + (el.clientHeight - pad.top - pad.bottom) / 2 });
    const goal = mid(), now = { ...goal, r: 0 };
    root.onpointermove = e => { if (on || e.pointerType === 'touch' || e.target.closest('header')) return; const b = root.getBoundingClientRect(); goal.x = e.clientX - b.left; goal.y = e.clientY - b.top; };
    const tick = () => { requestAnimationFrame(tick); if (root.hidden) return; if (on) Object.assign(goal, m.project(on.at)); const k = calm || (on && Math.hypot(goal.x - now.x, goal.y - now.y) < 60) ? 1 : .14; now.x += (goal.x - now.x) * k; now.y += (goal.y - now.y) * k; now.r += ((on ? big() : small()) - now.r) * .1;
      elR.style.clipPath = `circle(${now.r}px at ${now.x}px ${now.y}px)`; ring.style.width = ring.style.height = now.r * 2 + 10 + 'px'; ring.style.transform = `translate(${now.x - now.r - 5}px,${now.y - now.r - 5}px)`; if (on) tag.style.transform = `translate(${now.x - 160}px,${now.y + now.r - 46}px)`; };
    tick();
    const rows = () => (index.innerHTML = list.slice(0, 60).map(c => `<li><button data-c="${c.slug}" aria-current="${c === on}"><b class="n">${esc(c.name)}</b><small>${esc(c.about)}</small></button></li>`).join('') || '<li>مفيش شركة بالاسم ده</li>');
    const pick = c => { on = c; tag.hidden = !c; index.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.c === c?.slug)); if (!c) return void Object.assign(goal, mid()); tag.innerHTML = `<button class="x" aria-label="إغلاق">${i('X')}</button><h2 class="n">${esc(c.name)}</h2><p>${esc(c.about)}</p>${acts(c)}`; $('.x', tag).onclick = () => pick(null); m.flyTo({ center: c.at, zoom: 17.4, duration: calm ? 0 : 2400 }); };
    index.onclick = e => { const b = e.target.closest('[data-c]'); if (b) pick(by.get(b.dataset.c)); }; m.on('click', 'p', e => pick(by.get(e.features[0].properties.slug)));
    input.oninput = () => { list = match(input.value); for (const x of [m, r]) x.getSource('p').setData(geo(list)); rows(); }; rows();
    return { maps: [m, r], pick };
  },
  m: r => pro({ gl, $, esc, i, all, by, sectors, LOOK, match, photo, base, tint, aerial, make, ready, phone, effects, play, wait, morph, metres, calm, mails, mailOf, hasSite, domain, contacts, pages, letter, sender, sent, API, fc, ft })(r),
};
const live = {}; window.live = live;
async function show(id) {
  document.querySelectorAll('section').forEach(s => (s.hidden = s.id !== id));
  document.querySelectorAll('[data-to]').forEach(b => b.setAttribute('aria-pressed', b.dataset.to === id));
  history.replaceState(null, '', '#' + id);
  live[id] ??= designs[id]($('#' + id)); (await live[id]).maps.forEach(m => m.resize());
}
if ($('.chooser')) $('.chooser').onclick = e => { const b = e.target.closest('[data-to]'); if (b) show(b.dataset.to); };
show(location.hash.slice(1) in designs && $(location.hash) ? location.hash.slice(1) : 'm').catch(e => { failed(); throw e; });
