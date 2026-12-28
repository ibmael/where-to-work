import { createPublicKey, verify } from 'node:crypto';

const FRESH = 15 * 60,
  ISSUERS = ['https://accounts.google.com', 'accounts.google.com'],
  GMAIL = /^(gmail|googlemail)\.com$/;
const read = part => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

let kept = [];
/** Google's public keys, read again when a token is signed with one we have not seen. */
const googleKeys = async kid => {
  if (!kept.some(key => key.kid === kid))
    kept = (
      await (await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(8000) })).json()
    ).keys;
  return kept.find(key => key.kid === kid);
};

/** Gmail reads a.b+c@gmail.com and ab@googlemail.com as one mailbox. */
export const mailboxOf = email => {
  const [name, host] = email.toLowerCase().split('@');
  return GMAIL.test(host) ? `${name.split('+')[0].replaceAll('.', '')}@gmail.com` : `${name}@${host}`;
};

/** Resolves to the address that Google says belongs to the visitor, or to null. Only addresses that Google itself runs count:
    for any other, the account may have been opened by someone who no longer holds the address. */
export const prover =
  (audience, keyOf = googleKeys, now = () => Date.now() / 1000) =>
  async token => {
    const [head, body, seal, more] = String(token ?? '').split('.');
    if (!seal || more !== undefined || token.length > 5000) return null;
    let header, claims;
    try {
      header = read(head);
      claims = read(body);
    } catch {
      return null;
    }
    if (header.alg !== 'RS256') return null;
    const jwk = await keyOf(header.kid);
    if (
      !jwk ||
      !verify(
        'RSA-SHA256',
        Buffer.from(`${head}.${body}`),
        createPublicKey({ key: jwk, format: 'jwk' }),
        Buffer.from(seal, 'base64url'),
      )
    )
      return null;
    if (
      !ISSUERS.includes(claims.iss) ||
      claims.aud !== audience ||
      !(claims.exp > now()) ||
      !(claims.iat > now() - FRESH) ||
      claims.email_verified !== true
    )
      return null;
    const email = String(claims.email ?? '').toLowerCase(),
      host = email.split('@')[1];
    return host && (GMAIL.test(host) || claims.hd === host) ? email : null;
  };
