/* Sends an application from the visitor's own Gmail, straight from the browser. Google asks them first;
   the permission can send only, it cannot read their mail, and it is forgotten when the page closes. */
import { CLIENT } from './google.js';

const SCOPE = 'https://www.googleapis.com/auth/gmail.send', GMAIL = /@(gmail|googlemail)\.com$/i;
let script, token = null;
export const direct = email => !!CLIENT && GMAIL.test(email ?? '');
/** Google's window must open at the moment of the press, so its script is brought in before that. */
export const ready = () => (script ??= new Promise((ok, no) => { if (window.google?.accounts?.oauth2) return ok(); const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { script = null; s.remove(); no(new Error('google')); }; document.head.append(s); }));
export const forget = () => (token = null);

const allow = email => new Promise((ok, no) => { if (token?.email === email && token.until > Date.now()) return ok(token.key); if (!window.google?.accounts?.oauth2) return no(new Error('google'));
  google.accounts.oauth2.initTokenClient({ client_id: CLIENT, scope: `openid email ${SCOPE}`, login_hint: email, error_callback: e => no(new Error(e.type === 'popup_failed_to_open' ? 'popup' : 'closed')),
    callback: async r => { if (r.error || !r.scope?.split(' ').includes(SCOPE)) return no(new Error('refused')); const who = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${r.access_token}` } }).then(x => x.json()).catch(() => null); if (!who?.email) return no(new Error('google')); if (plain(who.email) !== plain(email)) return no(new Error('other')); token = { email, key: r.access_token, until: Date.now() + (r.expires_in - 60) * 1000 }; ok(token.key); } }).requestAccessToken({ prompt: '' }); });
/** Gmail reads a.b@gmail.com and ab@googlemail.com as one mailbox. */
const plain = e => { const [name, host] = e.toLowerCase().split('@'); return /^(gmail|googlemail)\.com$/.test(host) ? name.split('+')[0].replaceAll('.', '') : `${name}@${host}`; };

const base64 = bytes => { let s = ''; for (let k = 0; k < bytes.length; k += 0x8000) s += String.fromCharCode(...bytes.subarray(k, k + 0x8000)); return btoa(s); };
const text64 = t => base64(new TextEncoder().encode(t)), lines = t => t.replace(/.{76}/g, '$&\r\n');
/** A header may hold plain letters only, in short pieces, so Arabic is carried as base64 words. */
const header = t => { const out = []; let part = ''; for (const c of t.replace(/\s+/g, ' ').trim()) { if (new TextEncoder().encode(part + c).length > 42) { out.push(part); part = ''; } part += c; } out.push(part); return out.map(p => `=?UTF-8?B?${text64(p)}?=`).join('\r\n '); };
export const message = async ({ from, to, subject, body, file }) => { if (/[\r\n,;<>]/.test(from + to)) throw new Error('address'); const edge = `wtw-${crypto.randomUUID()}`, name = encodeURIComponent(file.name).replace(/['()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return [`From: ${from}`, `To: ${to}`, `Subject: ${header(subject)}`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${edge}"`, '', `--${edge}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', lines(text64(body.replace(/\r?\n/g, '\r\n'))), `--${edge}`, 'Content-Type: application/pdf', `Content-Disposition: attachment; filename="${/^[\w .()-]+$/.test(file.name) ? file.name : 'CV.pdf'}"; filename*=UTF-8''${name}`, 'Content-Transfer-Encoding: base64', '', lines(base64(new Uint8Array(await file.arrayBuffer()))), `--${edge}--`, ''].join('\r\n'); };

/** Resolves when Gmail has taken the message. Otherwise the error says why; 'unsure' means it may have gone. */
export const send = async mail => { const key = await allow(mail.from), raw = await message(mail); let r; try { r = await fetch('https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'message/rfc822' }, body: raw, signal: AbortSignal.timeout(60000) }); } catch { throw new Error('unsure'); }
  if (r.ok) return; if (r.status === 401) forget(); throw new Error(r.status === 401 || r.status === 403 ? 'refused' : r.status === 429 ? 'many' : r.status >= 500 ? 'unsure' : 'google'); };
/** The way for everyone else: their own mail opens with the letter in it. A page cannot attach the file there.
    Returns true when the letter was too long for a link and has to be pasted. */
export const open = ({ from, to, subject, body }) => { const f = encodeURIComponent, words = f(body), long = words.length > 6000;
  if (GMAIL.test(from)) window.open(`https://mail.google.com/mail/?authuser=${f(from)}&view=cm&fs=1&to=${f(to)}&su=${f(subject)}${long ? '' : `&body=${words}`}`, '_blank', 'noopener'); else location.href = byApp({ to, subject, body: long ? '' : body }); return long; };
const byApp = ({ to, subject, body }) => `mailto:${encodeURIComponent(to).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
