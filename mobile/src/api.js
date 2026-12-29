/* Talking to the accounts of the site. The session is a cookie there; here it is kept in the phone's encrypted store
   and sent by hand, so it never lies in a cookie file that other parts of the app can read. */
import { fetch } from 'expo/fetch';
import * as SecureStore from 'expo-secure-store';
import { SITE } from './site.js';

const KEY = 'wtw-session',
  COOKIE = '__Host-wtw';
let token = null;

export const wake = async () => {
  token = await SecureStore.getItemAsync(KEY).catch(() => null);
  return !!token;
};
export const signedIn = () => !!token;
const hold = async value => {
  token = value || null;
  await (value ? SecureStore.setItemAsync(KEY, value) : SecureStore.deleteItemAsync(KEY)).catch(() => {});
};
/** Forgets the session on this phone, also when the server could not be told. */
export const forget = () => hold('');

/** Resolves to `{ ok, status, json, bytes }`, or to null when nothing answered. */
export async function ask(path, { method = 'GET', body, headers = {}, time = 15_000, as = 'json' } = {}) {
  const stop = new AbortController(),
    late = setTimeout(() => stop.abort(), time),
    raw = body instanceof Uint8Array;
  try {
    const r = await fetch(`${SITE}/api/${path}`, {
      method,
      signal: stop.signal,
      credentials: 'omit', // the cookie below is the only one
      headers: {
        Origin: SITE, // the server refuses changes that come from any other site
        ...(token && { Cookie: `${COOKIE}=${token}` }),
        ...(body && !raw && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body && !raw ? JSON.stringify(body) : body,
    });
    const set = r.headers.get('set-cookie')?.match(new RegExp(`${COOKIE}=([^;,]*)`));
    if (set) await hold(set[1]);
    return {
      ok: r.ok,
      status: r.status,
      json: as === 'json' ? await r.json().catch(() => null) : null,
      bytes: as === 'bytes' && r.ok ? new Uint8Array(await r.arrayBuffer()) : null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(late);
  }
}

/** A form with one file, written by hand: the app's own form would change the letters of an Arabic file name. */
export const formOf = (fields, file) => {
  const mark = `----wtw${Math.random().toString(36).slice(2)}${Date.now()}`,
    text = new TextEncoder(),
    name = file.name.replace(/["\r\n]/g, ' ');
  const parts = [
    ...Object.entries(fields).map(([k, v]) =>
      text.encode(`--${mark}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`),
    ),
    text.encode(
      `--${mark}\r\nContent-Disposition: form-data; name="cv"; filename="${name}"\r\nContent-Type: application/pdf\r\n\r\n`,
    ),
    file.bytes,
    text.encode(`\r\n--${mark}--\r\n`),
  ];
  const body = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    body.set(p, at);
    at += p.length;
  }
  return { body, headers: { 'Content-Type': `multipart/form-data; boundary=${mark}` } };
};
