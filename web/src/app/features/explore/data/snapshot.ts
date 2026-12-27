import { HttpErrorResponse, HttpInterceptorFn, HttpParams, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { filter, map } from 'rxjs';
import { APP_ENV } from '../../../core/app-env';
import type { Category, CompanyDetails, CompanyPoint, Lookup, LookupWithCount } from './company.models';

/** Everything the API knows, in one file. Written by scripts/make-site.mjs. */
export interface Snapshot {
  readonly companies: readonly CompanyDetails[];
  readonly categories: readonly Category[];
  readonly districts: readonly LookupWithCount[];
}

const API = '/api/v1/';

/** Answers API requests from a file on sites that are published without the API. */
export const snapshotInterceptor: HttpInterceptorFn = (request, next) => {
  if (inject(APP_ENV).apiUrl || !request.url.startsWith(API)) return next(request);
  const path = decodeURIComponent(request.url.slice(API.length));
  return next(request.clone({ url: 'data/snapshot.json', params: new HttpParams() })).pipe(
    filter((event) => event instanceof HttpResponse),
    map((response) => {
      const body = answer(response.body as Snapshot, path, request.params);
      if (!body) throw new HttpErrorResponse({ status: 404, statusText: 'Not Found', url: request.url });
      return response.clone({ body });
    }),
  );
};

export function answer(snapshot: Snapshot, path: string, params: HttpParams): unknown {
  if (path === 'categories' || path === 'districts') return snapshot[path];
  if (path === 'companies/map') return points(snapshot, params);
  return snapshot.companies.find(({ slug }) => path === `companies/${slug}`);
}

/** The same rules as Filter() in CompanyRepository.cs. */
function points({ companies, categories }: Snapshot, params: HttpParams): CompanyPoint[] {
  const [category, district] = [params.get('category'), params.get('district')];
  const words = normalize(params.get('search') ?? '')
    .split(' ')
    .filter((word) => word);
  const bySlug = new Map(categories.map((item) => [item.slug, item]));
  return companies
    .filter((company) => {
      const own = bySlug.get(company.category.slug);
      const sector = bySlug.get(own?.parentSlug ?? '');
      if (category && category !== own?.slug && category !== sector?.slug) return false;
      if (district && district !== company.district.slug) return false;
      if (!words.length) return true;
      const texts = [
        normalize(company.name.en, company.name.ar, company.address.en, company.address.ar),
        ...[company.district, own, sector].map((lookup?: Lookup) =>
          lookup ? normalize(lookup.name.en, lookup.name.ar) : '',
        ),
      ];
      return words.every((word) => texts.some((text) => text.includes(word)));
    })
    .map(({ slug, name, category, district, latitude, longitude, isDemo }) => ({
      slug,
      name,
      categorySlug: category.slug,
      districtSlug: district.slug,
      latitude,
      longitude,
      isDemo,
    }));
}

/** The same rules as SearchText.Normalize in the API. */
export function normalize(...parts: readonly string[]): string {
  return parts
    .map((part) =>
      part
        .trim()
        .normalize('NFD')
        .replace(/[\p{Mn}ـ]/gu, '')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/ٱ/g, 'ا')
        .toLowerCase(),
    )
    .filter((part) => part)
    .join(' ');
}
