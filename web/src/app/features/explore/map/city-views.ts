/** Camera positions shown in the landing page's window. */
export interface CityView {
  readonly center: [number, number];
  readonly zoom: number;
  readonly pitch: number;
  readonly bearing: number;
}

export const LANDING_VIEWS: readonly CityView[] = [
  // Along King Fahd Road: Al Faisaliah, Kingdom Centre behind it, and KAFD on the horizon.
  { center: [46.6835, 24.6935], zoom: 15.7, pitch: 72, bearing: -24 },
  // King Abdullah Financial District.
  { center: [46.6408, 24.7632], zoom: 15.9, pitch: 68, bearing: 35 },
  // Kingdom Centre from the north, with Al Faisaliah behind it.
  { center: [46.6744, 24.7105], zoom: 16, pitch: 72, bearing: 152 },
];
