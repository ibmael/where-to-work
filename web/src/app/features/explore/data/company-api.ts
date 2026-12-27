import { HttpResourceRef, httpResource } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { APP_ENV } from '../../../core/app-env';
import { Category, CompanyDetails, CompanyPoint, LookupWithCount } from './company.models';

export interface CompanyFilter {
  readonly search: string;
  readonly category: string;
  readonly district: string;
}

/** Knows the API's addresses. Each method must be called in an injection context. */
@Injectable({ providedIn: 'root' })
export class CompanyApi {
  private readonly base = `${inject(APP_ENV).apiUrl}/api/v1`;

  /** A new filter cancels the request that is still running. */
  points(filter: () => CompanyFilter): HttpResourceRef<CompanyPoint[] | undefined> {
    return httpResource<CompanyPoint[]>(() => ({
      url: `${this.base}/companies/map`,
      params: Object.fromEntries(Object.entries(filter()).filter(([, value]) => value)),
    }));
  }

  details(slug: () => string | null): HttpResourceRef<CompanyDetails | undefined> {
    return httpResource<CompanyDetails>(() => {
      const value = slug();
      return value ? `${this.base}/companies/${encodeURIComponent(value)}` : undefined;
    });
  }

  categories(): HttpResourceRef<Category[] | undefined> {
    return httpResource<Category[]>(() => `${this.base}/categories`);
  }

  districts(): HttpResourceRef<LookupWithCount[] | undefined> {
    return httpResource<LookupWithCount[]>(() => `${this.base}/districts`);
  }
}
