/* Small things that several parts of the panel use. */
import { calm } from '../motion.js';

export const ACCENT = '#d6f74c';
/** Reads a value that this browser keeps, or writes it when there is a second argument. */
export const store = (key, value) =>
  value === undefined
    ? JSON.parse(localStorage.getItem(key) ?? 'null')
    : localStorage.setItem(key, JSON.stringify(value));
/** A duration, or none for someone who asked for less motion. */
export const ms = n => (calm ? 0 : n);
export const num = n => n.toLocaleString('en');
