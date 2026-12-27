import { Localized } from '../../../core/i18n';

export interface Lookup {
  readonly slug: string;
  readonly name: Localized;
}

export interface LookupWithCount extends Lookup {
  readonly companyCount: number;
}

/** A sector has no parent. Its count includes the categories inside it. */
export interface Category extends LookupWithCount {
  readonly parentSlug: string | null;
}

export interface CompanyPoint {
  readonly slug: string;
  readonly name: Localized;
  readonly categorySlug: string;
  readonly districtSlug: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly isDemo: boolean;
}

export type CompanySize = 'Micro' | 'Small' | 'Medium' | 'Large' | 'Enterprise';

export interface CompanyDetails {
  readonly slug: string;
  readonly name: Localized;
  readonly description: Localized;
  readonly address: Localized;
  readonly category: Lookup;
  readonly district: Lookup;
  readonly logoUrl: string | null;
  readonly websiteUrl: string | null;
  readonly linkedInUrl: string | null;
  readonly contactEmail: string | null;
  readonly contactPhone: string | null;
  readonly size: CompanySize | null;
  readonly latitude: number;
  readonly longitude: number;
  readonly locationPrecision: 'DistrictApproximate' | 'Listed' | 'Verified';
  readonly isDemo: boolean;
  readonly sourceUrl: string | null;
}

export const SIZE_RANGE: Readonly<Record<CompanySize, string>> = {
  Micro: '1–10',
  Small: '11–50',
  Medium: '51–200',
  Large: '201–1000',
  Enterprise: '1000+',
};
