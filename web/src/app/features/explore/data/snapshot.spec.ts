import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_ENV } from '../../../core/app-env';
import type { CompanyDetails, CompanyPoint } from './company.models';
import { Snapshot, normalize, snapshotInterceptor } from './snapshot';

const both = (en: string, ar: string) => ({ en, ar });
const company = (slug: string, name: { en: string; ar: string }) =>
  ({
    slug,
    name,
    address: both('Tower 1', ''),
    category: { slug: 'banking', name: both('Banking', 'البنوك') },
    district: { slug: 'al-olaya', name: both('Al Olaya', 'العليا') },
  }) as CompanyDetails;
const snapshot: Snapshot = {
  companies: [company('a', both('Alinma', 'الإنماء')), company('b', both('Other', 'أخرى'))],
  categories: [
    { slug: 'finance', name: both('Finance', 'المال'), parentSlug: null, companyCount: 2 },
    { slug: 'banking', name: both('Banking', 'البنوك'), parentSlug: 'finance', companyCount: 2 },
  ],
  districts: [],
};

describe('a site without the API', () => {
  const ask = (url: string, params: Record<string, string> = {}, apiUrl = '') => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([snapshotInterceptor])),
        provideHttpClientTesting(),
        { provide: APP_ENV, useValue: { apiUrl, routingUrl: '', mapboxToken: '' } },
      ],
    });
    let slugs: string[] | number = [];
    TestBed.inject(HttpClient)
      .get<CompanyPoint[]>(`${apiUrl}/api/v1/${url}`, { params })
      .subscribe({
        next: (points) => (slugs = Array.isArray(points) ? points.map((p) => p.slug) : 1),
        error: ({ status }) => (slugs = status),
      });
    const http = TestBed.inject(HttpTestingController);
    if (!apiUrl) http.expectOne('data/snapshot.json').flush(snapshot);
    else http.expectOne((request) => request.url === `${apiUrl}/api/v1/${url}`);
    return slugs;
  };

  it('finds companies by words in any field, with either spelling', () => {
    expect(ask('companies/map', { search: 'انماء العليا' })).toEqual(['a']);
  });
  it('includes the categories inside a sector', () => {
    expect(ask('companies/map', { category: 'finance' })).toEqual(['a', 'b']);
  });
  it('leaves out other districts', () => {
    expect(ask('companies/map', { district: 'kafd' })).toEqual([]);
  });
  it('knows one company and reports an unknown one', () => {
    expect(ask('companies/a')).toBe(1);
    TestBed.resetTestingModule();
    expect(ask('companies/x')).toBe(404);
  });
  it('does nothing when there is an API', () => {
    ask('companies/map', {}, 'http://api');
  });
});

it('treats spellings as the API does', () => {
  expect(normalize('  Café ', '', 'شَركـة أبوظبى')).toBe('cafe شركه ابوظبي');
});
