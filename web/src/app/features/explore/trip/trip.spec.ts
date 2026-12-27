import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import type { CompanyPoint } from '../data/company.models';
import { Position, toLine } from './line';
import { Route, RouteApi } from './route-api';
import { Trip } from './trip';
import { Fix, UserLocation } from './user-location';

const company = { slug: 'a', longitude: 46.7, latitude: 24.72 } as CompanyPoint;
const route: Route = {
  line: toLine([
    [46.7, 24.7],
    [46.7, 24.71],
    [46.7, 24.72],
  ]),
  seconds: 200,
  steps: [
    { at: 0, type: 'depart', modifier: '', road: '' },
    { at: 1112, type: 'turn', modifier: 'right', road: 'King Fahd Road' },
  ],
};

describe('Trip', () => {
  let trip: Trip;
  let answers: Subject<Route>[];
  const fix = signal<Fix | null>(null);
  const location = {
    fix,
    start: vi.fn(),
    choose: (at: Position) => fix.set({ at, accuracy: 0, source: 'chosen' }),
  };
  const move = (at: Position) => {
    fix.set({ at, accuracy: 10, source: 'device' });
    TestBed.tick();
  };

  beforeEach(() => {
    fix.set(null);
    answers = [];
    const drive = () => {
      const answer = new Subject<Route>();
      answers.push(answer);
      return answer;
    };
    TestBed.configureTestingModule({
      providers: [
        Trip,
        { provide: UserLocation, useValue: location },
        { provide: RouteApi, useValue: { drive } },
      ],
    });
    trip = TestBed.inject(Trip);
  });

  const setOff = () => {
    trip.begin(company);
    move([46.7, 24.7]);
    answers[0].next(route);
    trip.follow();
  };

  it('asks for the position, then for a route', () => {
    trip.begin(company);
    expect(location.start).toHaveBeenCalled();
    expect(trip.phase()).toBe('locating');
    move([46.7, 24.7]);
    expect(trip.phase()).toBe('planning');
    answers[0].next(route);
    expect(trip.phase()).toBe('ready');
    expect(trip.secondsLeft()).toBeCloseTo(200);
  });

  it('counts down along the route and announces the next turn', () => {
    setOff();
    move([46.7, 24.705]);
    expect(trip.metresLeft()).toBeCloseTo(1668, 0);
    expect(trip.secondsLeft()).toBeCloseTo(150, 0);
    expect(trip.nextStep()?.metres).toBeCloseTo(556, 0);
  });

  it('arrives', () => {
    setOff();
    move([46.7, 24.7198]);
    expect(trip.phase()).toBe('arrived');
  });

  it('does not arrive when the end of the route is only the nearest point', () => {
    setOff();
    move([46.72, 24.73]);
    expect(trip.phase()).not.toBe('arrived');
  });

  it('plans again after leaving the route, but not on every update', () => {
    vi.useFakeTimers({ now: Date.now() + 60_000 });
    setOff();
    move([46.703, 24.705]);
    expect(answers).toHaveLength(1);
    vi.advanceTimersByTime(11_000);
    move([46.704, 24.705]);
    move([46.705, 24.705]);
    expect(answers).toHaveLength(2);
    expect(trip.phase()).toBe('moving');
    vi.useRealTimers();
  });

  it('does not offer to drive from another country, and accepts a start chosen by hand', () => {
    trip.begin(company);
    move([31.2, 30]);
    expect(trip.phase()).toBe('far');
    trip.chooseStart();
    trip.startFrom([46.7, 24.7]);
    TestBed.tick();
    answers[0].next(route);
    expect(trip.phase()).toBe('ready');
  });
});
