import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { APP_ENV } from '../../../core/app-env';
import { CompanyPoint } from './company.models';
import { ExploreStore } from './explore-store';

const point = (slug: string): CompanyPoint => ({
  slug,
  name: { en: slug, ar: slug },
  categorySlug: 'cloud',
  districtSlug: 'kafd',
  latitude: 24.7,
  longitude: 46.6,
  isDemo: true,
});

describe('ExploreStore', () => {
  let store: ExploreStore;
  let http: HttpTestingController;
  const settle = async () => {
    TestBed.tick();
    await TestBed.inject(ApplicationRef).whenStable();
  };
  const map = (query = '') => `http://api/api/v1/companies/map${query}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ExploreStore,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_ENV, useValue: { apiUrl: 'http://api', routingUrl: 'http://osrm', mapboxToken: '' } },
      ],
    });
    store = TestBed.inject(ExploreStore);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  const answerFirstLoad = async () => {
    for (const request of http.match(map())) request.flush([point('a'), point('b')]);
    http.expectOne('http://api/api/v1/categories').flush([]);
    http.expectOne('http://api/api/v1/districts').flush([]);
    await settle();
  };

  it('shows every company at first', async () => {
    expect(store.firstLoad()).toBe(true);
    await answerFirstLoad();
    expect([...store.shownSlugs()]).toEqual(['a', 'b']);
  });

  it('keeps the old pins until the new filter answers', async () => {
    await answerFirstLoad();
    expect(store.shownSlugs().size).toBe(2);
    store.category.set('cloud');
    TestBed.tick();
    expect(store.shownSlugs().size).toBe(2);
    http.expectOne(map('?category=cloud')).flush([point('b')]);
    await settle();
    expect([...store.shownSlugs()]).toEqual(['b']);
    expect(store.companies().length).toBe(2);
  });

  it('reports a failure and recovers on retry', async () => {
    for (const request of http.match(() => true)) request.flush(null, { status: 500, statusText: 'x' });
    await settle();
    expect(store.failed()).toBe(true);
    store.retry();
    TestBed.tick();
    await answerFirstLoad();
    expect(store.failed()).toBe(false);
  });
});
