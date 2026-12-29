/* A small state outside React, which draws the components that read it again when it changes. */
import { useSyncExternalStore } from 'react';

export const store = state => {
  let version = 0;
  const listeners = new Set(),
    listen = l => (listeners.add(l), () => listeners.delete(l));
  return {
    state,
    set(change) {
      Object.assign(state, change);
      version++;
      for (const l of listeners) l();
    },
    use() {
      useSyncExternalStore(listen, () => version);
      return state;
    },
  };
};
