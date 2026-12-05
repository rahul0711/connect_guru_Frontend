// Expo config plugin: keep the app light on Android, even when the phone is in dark mode.
// The app's screens use a fixed light design, but MIUI / Android "force dark" was darkening
// the window and splash screen behind them. This opts the app out of forced dark mode.
const { withAndroidStyles } = require('expo/config-plugins');

const STYLES = ['AppTheme', 'Theme.App.SplashScreen'];
const ITEM = 'android:forceDarkAllowed';

module.exports = function withLightOnlyTheme(config) {
  return withAndroidStyles(config, (cfg) => {
    for (const style of cfg.modResults.resources.style ?? []) {
      if (!STYLES.includes(style.$.name)) continue;
      style.item = (style.item ?? []).filter((i) => i.$.name !== ITEM);
      style.item.push({ $: { name: ITEM }, _: 'false' });
    }
    return cfg;
  });
};
