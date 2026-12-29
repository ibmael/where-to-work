/* What this browser keeps between visits. */
/** Reads a value, or writes it when there is a second argument. */
export const store = (key, value) =>
  value === undefined ? kept(key) : localStorage.setItem(key, JSON.stringify(value));
/** What an older version or a full disk left broken counts as nothing, so the page still opens. */
const kept = key => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
