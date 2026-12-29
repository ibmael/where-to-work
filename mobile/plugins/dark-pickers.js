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
module.exports = config =>
  withAndroidStyles(config, c => {
    const { setStylesItem } = AndroidConfig.Styles,
      put = (parent, name, value) =>
        (c.modResults = setStylesItem({ xml: c.modResults, parent, item: { $: { name }, _: value } }));
    for (const [name, value] of Object.entries(LOOK))
      put({ name: NAME, parent: 'android:Theme.Material.Dialog.Alert' }, name, value);
    const app = AndroidConfig.Styles.getAppThemeGroup();
    for (const name of ['android:datePickerDialogTheme', 'android:timePickerDialogTheme'])
      put(app, name, `@style/${NAME}`);
    return c;
  });
