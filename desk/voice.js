/* Directions read aloud by the device's own voice. Nothing is recorded or sent by this page. */
import { LANG } from './lang.js';
import { sound } from './sound.js';

const KEY = 'wtw-pro-voice',
  talk = window.speechSynthesis;
let on = localStorage.getItem(KEY) !== 'off',
  kept = null;
const mine = () => talk?.getVoices().find(v => v.lang.toLowerCase().startsWith(LANG));
talk?.getVoices(); // some browsers fill the list only after the first question

export const voice = {
  get on() {
    return on;
  },
  set on(v) {
    on = v;
    localStorage.setItem(KEY, v ? 'on' : 'off');
    if (!v) voice.stop();
  },
  /** False when the device has voices but none that speaks this language. */
  get able() {
    return !!talk && (!talk.getVoices().length || !!mine());
  },
  /** The newest direction replaces one that is still being read, unless that one was said with `keep`. */
  say(words, keep) {
    if (!on || !sound.on || !voice.able) return;
    if (!kept) talk.cancel();
    const u = new SpeechSynthesisUtterance(words);
    if (keep) {
      kept = u;
      u.onend = u.onerror = () => kept === u && (kept = null);
    }
    u.lang = LANG === 'ar' ? 'ar-SA' : 'en-US';
    const v = mine();
    if (v) u.voice = v;
    talk.speak(u);
  },
  stop() {
    kept = null;
    talk?.cancel();
  },
};
