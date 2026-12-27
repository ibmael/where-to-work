import { InjectionToken } from '@angular/core';

export interface AppEnv {
  /** Empty on a site that is published with a copy of the data and no API. */
  readonly apiUrl: string;
  readonly routingUrl: string;
  readonly mapboxToken: string;
}

declare global {
  interface Window {
    __wtw?: AppEnv;
  }
}

/** Values written to env.js from environment variables by scripts/write-env.mjs. */
export const APP_ENV = new InjectionToken<AppEnv>('APP_ENV', {
  providedIn: 'root',
  factory: () => ({
    apiUrl: 'http://localhost:5080',
    routingUrl: 'https://router.project-osrm.org',
    mapboxToken: '',
    ...window.__wtw,
  }),
});
