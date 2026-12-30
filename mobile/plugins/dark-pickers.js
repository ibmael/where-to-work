/* The phone's own calendar and clock, dark and in the colours of the app. */
const { withAndroidStyles, AndroidConfig } = require('expo/config-plugins');

const NAME = 'PickerDialog';
const LOOK = {
  'android:colorAccent': '#d6f74c',
  'android:colorControlActivated': '#d6f74c',
  'android:colorBackground': '#171b1e',
  'android:colorBackgroundFloating': '#171b1e',
  'android:textColorPrimaryInverse': '#10140a',
};
/** Their heads and the face of the clock are grey unless they are told otherwise. */
const PARTS = [
  ['PickerDay', 'DatePicker', 'android:datePickerStyle', { 'android:headerBackground': '#171b1e' }],
  [
    'PickerHour',
    'TimePicker',
    'android:timePickerStyle',
    { 'android:headerBackground': '#171b1e', 'android:numbersBackgroundColor': '#0e1214' },
  ],
];
module.exports = config =>
  withAndroidStyles(config, c => {
    const { setStylesItem } = AndroidConfig.Styles,
      put = (parent, name, value) =>
        (c.modResults = setStylesItem({ xml: c.modResults, parent, item: { $: { name }, _: value } }));
    for (const [name, value] of Object.entries(LOOK))
      put({ name: NAME, parent: 'android:Theme.Material.Dialog.Alert' }, name, value);
    for (const [style, parent, use, look] of PARTS) {
      for (const [name, value] of Object.entries(look))
        put({ name: style, parent: `android:Widget.Material.${parent}` }, name, value);
      put({ name: NAME, parent: 'android:Theme.Material.Dialog.Alert' }, use, `@style/${style}`);
    }
    const app = AndroidConfig.Styles.getAppThemeGroup();
    for (const name of ['android:datePickerDialogTheme', 'android:timePickerDialogTheme'])
      put(app, name, `@style/${NAME}`);
    return c;
  });
