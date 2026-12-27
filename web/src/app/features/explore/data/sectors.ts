import {
  lucideBriefcase,
  lucideBuilding2,
  lucideCpu,
  lucideFactory,
  lucideHardHat,
  lucideLandmark,
  lucideShoppingBag,
} from '@ng-icons/lucide';

export interface SectorLook {
  readonly color: string;
  readonly icon: string;
}

const LOOKS: Readonly<Record<string, SectorLook>> = {
  technology: { color: '#2355c9', icon: 'lucideCpu' },
  'real-estate': { color: '#0b6b4c', icon: 'lucideBuilding2' },
  construction: { color: '#b4500b', icon: 'lucideHardHat' },
  finance: { color: '#6d3bb3', icon: 'lucideLandmark' },
  business: { color: '#0d6b80', icon: 'lucideBriefcase' },
  industry: { color: '#76600e', icon: 'lucideFactory' },
  consumer: { color: '#b3245c', icon: 'lucideShoppingBag' },
};

/** The colour and icon of a sector, the same on the map, in lists and in filters. */
export const sectorLook = (sector: string): SectorLook => LOOKS[sector] ?? LOOKS['business'];

export const SECTOR_ICONS = {
  lucideBriefcase,
  lucideBuilding2,
  lucideCpu,
  lucideFactory,
  lucideHardHat,
  lucideLandmark,
  lucideShoppingBag,
};

export const SECTOR_COLORS = Object.values(LOOKS).map((look) => look.color);
