/* A code by email, sent and checked by the sign-in service that comes with the database. The service opens a record of its own for
   the address, which is removed at once: the account is here. */
const CODE = /^\d{6}$/;

export const codes = ({ base, site, query, get = fetch }) => {
  const ask = (path, body) =>
    get(`${base}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: site },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
  return {
    /** Resolves to whether the code is on its way. */
    async send(email) {
      const r = await ask('email-otp/send-verification-otp', { email, type: 'sign-in' });
      if (!r?.ok) console.error('code not sent', r?.status ?? 'no answer');
      return !!r?.ok;
    },
    /** Resolves to true or false, and to null when the service did not answer. */
    async check(email, code) {
      if (!CODE.test(code)) return false;
      const r = await ask('sign-in/email-otp', { email, otp: code });
      if (!r || r.status >= 500) return null;
      if (!r.ok) return false;
      await query('delete from neon_auth."user" where lower(email) = $1', [email]).catch(e => console.error(e.message));
      return true;
    },
  };
};
