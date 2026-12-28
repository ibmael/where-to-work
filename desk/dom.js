/* Small helpers for the page. */
import icons from './icons.js';

export const $ = (selector, root = document) => root.querySelector(selector);
export const esc = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const i = name => `<i aria-hidden="true">${icons[name]}</i>`;
export const phone = () => innerWidth <= 760;
