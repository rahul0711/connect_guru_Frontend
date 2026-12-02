// Expo config plugin: signs `assembleRelease` with the Connect Guru keystore when the
// CONNECTGURU_UPLOAD_* Gradle properties are set (kept in ~/.gradle/gradle.properties,
// never in the repo). Without them, release builds fall back to the debug key.
// Living in a plugin means `npx expo prebuild --clean` keeps the signing setup.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// connectguru-release-signing';

const RELEASE_SIGNING = `
        release { ${MARKER}
            if (project.hasProperty('CONNECTGURU_UPLOAD_STORE_FILE')) {
                storeFile file(CONNECTGURU_UPLOAD_STORE_FILE)
                storePassword CONNECTGURU_UPLOAD_STORE_PASSWORD
                keyAlias CONNECTGURU_UPLOAD_KEY_ALIAS
                keyPassword CONNECTGURU_UPLOAD_KEY_PASSWORD
            }
        }`;

function addReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  const withConfig = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${RELEASE_SIGNING}`);
  // Point the release build type at the release config (first match after `release {` in buildTypes).
  return withConfig.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    "$1signingConfig project.hasProperty('CONNECTGURU_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
  );
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
};
