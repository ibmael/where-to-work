import { TestBed } from '@angular/core/testing';
import { Category } from '../data/company.models';
import { CategorySwitches } from './category-switches';

const category = (slug: string, parentSlug: string | null = null): Category => ({
  slug,
  parentSlug,
  name: { en: slug, ar: slug },
  companyCount: 1,
});

describe('CategorySwitches', () => {
  const setup = async (active: string) => {
    const fixture = TestBed.createComponent(CategorySwitches);
    const chosen: string[] = [];
    fixture.componentRef.setInput('categories', [
      category('real-estate'),
      category('finance'),
      category('valuation', 'real-estate'),
    ]);
    fixture.componentRef.setInput('active', active);
    fixture.componentInstance.activeChange.subscribe((slug) => chosen.push(slug));
    await fixture.whenStable();
    const switches = [...fixture.nativeElement.querySelectorAll('[aria-pressed]')] as HTMLButtonElement[];
    const names = switches.map((button) => button.textContent!.replace(/\d/g, '').trim());
    return { chosen, names, press: (name: string) => switches[names.indexOf(name)].click() };
  };

  it('shows only sectors at first', async () => {
    const { names, chosen, press } = await setup('');
    expect(names).toEqual(['real-estate', 'finance']);
    press('real-estate');
    expect(chosen).toEqual(['real-estate']);
  });

  it('shows a sector with its categories, and steps back out', async () => {
    const inside = await setup('valuation');
    expect(inside.names).toEqual(['real-estate', 'valuation']);
    inside.press('valuation');
    expect(inside.chosen).toEqual(['real-estate']);

    const sector = await setup('real-estate');
    sector.press('real-estate');
    expect(sector.chosen).toEqual(['']);
  });
});
