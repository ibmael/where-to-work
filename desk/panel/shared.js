/* Small things that several parts of the panel use. */
import { calm } from '../motion.js';

export const ACCENT = '#d6f74c';
export { store } from '../store.js';
/** A duration, or none for someone who asked for less motion. */
export const ms = n => (calm ? 0 : n);
export const num = n => n.toLocaleString('en');
