import { Routes, UrlSegment } from '@angular/router';

/** One route for both addresses, so the map keeps running when the landing page opens it. */
const landingOrMap = (url: UrlSegment[]) =>
  url.length === 0 || (url.length === 1 && url[0].path === 'map') ? { consumed: url } : null;

export const routes: Routes = [
  {
    matcher: landingOrMap,
    loadComponent: () => import('./features/explore/explore-page').then((m) => m.ExplorePage),
  },
  { path: '**', redirectTo: '' },
];
