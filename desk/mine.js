/* A visitor's own applications. They are kept in this browser alone and never sent anywhere. */
const KEY = 'wtw-mine', FOLLOW_UP = 7;
const day = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const all = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch { return []; } };
const save = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; } };

/** The same shape as the owner's record from the API, so that one dashboard shows both. */
export const read = () => ({ today: day(), applications: all().map(a => ({ email: '', person: '', subject: '', notes: '', reply: '', nextStep: '', ...a })), positions: [], contacted: [] });
export const add = (company, slug, source) => save([...all().filter(a => a.slug !== slug), { id: slug, slug, company, source, status: 'Applied', sentOn: day(), repliedOn: '', followUpOn: day(FOLLOW_UP) }]);
export const drop = id => save(all().filter(a => a.id !== id));
export const change = (id, { status, followedUp }) => save(all().map(a => (a.id !== id ? a : followedUp ? { ...a, followUpOn: day(FOLLOW_UP) } : { ...a, status, repliedOn: day(), followUpOn: '' })));
