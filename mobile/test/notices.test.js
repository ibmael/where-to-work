/* What the phone will say later, and when. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noticesFor } from '../src/notices.js';

const T = (words, ...values) => words.replace(/\{(\d)\}/g, (_, n) => values[n]),
  NOW = Date.parse('2027-01-03T12:00:00+03:00'),
  one = more => ({ id: 'x', company: 'X', source: 'Email', status: 'Applied', followUpOn: '', meetsAt: '', ...more }),
  plan = list => noticesFor(list, T, 'en', NOW),
  when = n => new Date(n.at + 108e5).toISOString().slice(0, 16);

test('tells about an interview the evening before and two hours before, on the clock of Riyadh', () => {
  const list = plan([one({ status: 'Interview', meetsAt: '2027-01-05T07:30:00Z' })]);
  assert.deepEqual(list.map(when), ['2027-01-04T20:00', '2027-01-05T08:30']);
  assert.match(list[0].body, /10:30/);
  assert.deepEqual(list[0].look, { tab: 'reply', id: 'x' });
});

test('says one thing for all the companies of a day, and nothing about days that passed', () => {
  const list = plan([
    one({ id: 'a', followUpOn: '2027-01-06' }),
    one({ id: 'b', followUpOn: '2027-01-06' }),
    one({ id: 'c', followUpOn: '2027-01-07' }),
    one({ id: 'd', followUpOn: '2027-01-01' }),
    one({ id: 'e', followUpOn: '2027-01-08', status: 'Rejected' }),
  ]);
  assert.deepEqual(list.map(when), ['2027-01-06T10:00', '2027-01-07T10:00']);
  assert.deepEqual(
    list.map(n => n.look.id),
    [null, 'c'],
  );
});

test('is quiet about an interview without a time or in the past', () =>
  assert.deepEqual(
    plan([one({ status: 'Interview' }), one({ status: 'Interview', meetsAt: '2027-01-02T07:30:00Z' })]),
    [],
  ));
