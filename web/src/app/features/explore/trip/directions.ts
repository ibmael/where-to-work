import type { Lang } from '../../../core/i18n';
import type { Position } from './line';
import type { Step } from './route-api';

const words: Record<Lang, Record<string, string>> = {
  en: {
    left: 'Turn left',
    right: 'Turn right',
    'slight left': 'Keep left',
    'slight right': 'Keep right',
    'sharp left': 'Turn sharp left',
    'sharp right': 'Turn sharp right',
    uturn: 'Make a U-turn',
    straight: 'Go straight',
    roundabout: 'Go through the roundabout',
    exit: 'Take the exit',
    merge: 'Join the road',
    arrive: 'Arrive at the company',
    onto: ' onto ',
  },
  ar: {
    left: 'انعطف يسارًا',
    right: 'انعطف يمينًا',
    'slight left': 'الزم اليسار',
    'slight right': 'الزم اليمين',
    'sharp left': 'انعطف يسارًا بحدة',
    'sharp right': 'انعطف يمينًا بحدة',
    uturn: 'استدر للخلف',
    straight: 'واصل إلى الأمام',
    roundabout: 'اعبر الدوار',
    exit: 'خذ المخرج',
    merge: 'ادخل الطريق',
    arrive: 'الوصول إلى الشركة',
    onto: ' إلى ',
  },
};

/** What to do at a manoeuvre, for example "Turn right onto King Fahd Road". */
export function describeStep({ type, modifier, road }: Step, lang: Lang): string {
  const w = words[lang];
  if (type === 'arrive') return w['arrive'];
  const action = /roundabout|rotary/.test(type)
    ? w['roundabout']
    : type === 'off ramp'
      ? w['exit']
      : type === 'merge'
        ? w['merge']
        : (w[modifier] ?? w['straight']);
  return road ? action + w['onto'] + road : action;
}

export type StepIcon = 'left' | 'right' | 'back' | 'straight' | 'round' | 'flag';
export function stepIcon({ type, modifier }: Step): StepIcon {
  if (type === 'arrive') return 'flag';
  if (/roundabout|rotary/.test(type)) return 'round';
  if (modifier === 'uturn') return 'back';
  return modifier.includes('left') ? 'left' : modifier.includes('right') ? 'right' : 'straight';
}

export function formatDistance(metres: number, lang: Lang): string {
  const [m, km] = lang === 'ar' ? ['م', 'كم'] : ['m', 'km'];
  if (metres < 1000) return `${Math.max(10, Math.round(metres / 10) * 10)} ${m}`;
  return `${metres < 10_000 ? (metres / 1000).toFixed(1) : Math.round(metres / 1000).toLocaleString('en')} ${km}`;
}

export function formatDuration(seconds: number, lang: Lang): string {
  const [min, h] = lang === 'ar' ? ['د', 'س'] : ['min', 'h'];
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes < 60 ? `${minutes} ${min}` : `${Math.floor(minutes / 60)} ${h} ${minutes % 60} ${min}`;
}

/** Opens Google Maps with driving directions from wherever the visitor is. On phones it opens the app. */
export const googleMapsUrl = (place: { latitude: number; longitude: number }): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}&travelmode=driving`;

/** Google's photos of the street, looking at the company. Needs no key. Many side streets have no photos. */
export const streetViewUrl = ([lng, lat]: Position, heading: number): string =>
  `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lng.toFixed(6)}&heading=${Math.round(heading) % 360}`;

/** Google Earth's photographed 3D city around a company. Riyadh's streets are about 610 m above sea level. */
export const googleEarthUrl = ({ latitude, longitude }: { latitude: number; longitude: number }): string =>
  `https://earth.google.com/web/@${latitude},${longitude},610a,420d,35y,0h,62t,0r`;
