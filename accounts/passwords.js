import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password, salt) =>
  new Promise((done, fail) =>
    scrypt(password.normalize('NFKC'), salt, 32, COST, (error, key) => (error ? fail(error) : done(key))),
  );

export const digest = text => createHash('sha256').update(text).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}:${(await derive(password, salt)).toString('base64')}`;
}

const NOBODY = `${randomBytes(16).toString('base64')}:${randomBytes(32).toString('base64')}`;

/** Does the same work when there is no such account, so that the time taken does not reveal which emails exist. */
export async function checkPassword(password, stored) {
  const [salt, key] = (stored ?? NOBODY).split(':').map(part => Buffer.from(part, 'base64'));
  return timingSafeEqual(await derive(password, salt), key) && stored != null;
}
