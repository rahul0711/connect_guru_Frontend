// Expo config plugin: smaller, faster Android release builds.
// Lives in a plugin (not a hand edit) so `npx expo prebuild --clean` keeps it.
//
// - reactNativeArchitectures: real phones are ARM. x86 / x86_64 are only for PC emulators
//   and made up ~40% of the APK. (Use an ARM emulator image, or override this property
//   locally with -PreactNativeArchitectures=..., if you need x86 builds.)
// - R8 minify + resource shrinking: removes unused Java/Kotlin code and resources from
//   release builds. Libraries ship their own keep rules; debug builds are unaffected.
const { withGradleProperties } = require('expo/config-plugins');

const PROPS = {
  reactNativeArchitectures: 'armeabi-v7a,arm64-v8a',
  'android.enableMinifyInReleaseBuilds': 'true',
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
};

module.exports = function withAndroidReleaseOptimizations(config) {
  return withGradleProperties(config, (cfg) => {
    for (const [key, value] of Object.entries(PROPS)) {
      const existing = cfg.modResults.find((item) => item.type === 'property' && item.key === key);
      if (existing) existing.value = value;
      else cfg.modResults.push({ type: 'property', key, value });
    }
    return cfg;
  });
};
