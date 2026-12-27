import { TestBed } from '@angular/core/testing';
import { SavedCompanies } from './saved-companies';

const reopened = (): SavedCompanies => {
  TestBed.resetTestingModule();
  return TestBed.inject(SavedCompanies);
};

describe('SavedCompanies', () => {
  beforeEach(() => localStorage.removeItem('wtw-saved'));

  it('is still there after the page is opened again', () => {
    const saved = reopened();
    saved.toggle('a');
    saved.change('a', { status: 'interview', note: 'Bring the CV', at: '2027-01-03T10:00' });
    expect(reopened().get('a')).toEqual({
      slug: 'a',
      status: 'interview',
      note: 'Bring the CV',
      at: '2027-01-03T10:00',
    });
  });

  it('brings the note back when a company is removed by mistake', () => {
    const saved = reopened();
    saved.toggle('a');
    saved.change('a', { note: 'Ask for Sara' });
    saved.toggle('a');
    expect(saved.slugs().size).toBe(0);
    saved.toggle('a');
    expect(saved.get('a')?.note).toBe('Ask for Sara');
  });

  it('ignores stored text that is damaged', () => {
    localStorage.setItem('wtw-saved', '{oops');
    expect(reopened().slugs().size).toBe(0);
    localStorage.setItem('wtw-saved', '[null, 3, {"slug":"a","status":"?","at":"soon"}]');
    expect(reopened().get('a')).toEqual({ slug: 'a', status: 'interested', note: '', at: '' });
  });

  it('does not report new companies while a note is typed', () => {
    const saved = reopened();
    saved.toggle('a');
    const before = saved.slugs();
    saved.change('a', { note: 'x' });
    expect(saved.slugs()).toBe(before);
  });
});
