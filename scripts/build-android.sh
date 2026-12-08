#!/bin/sh
# Builds the release APK for one of the two apps and copies it to the Desktop.
#   sh scripts/build-android.sh customer   → ~/Desktop/ConnectGuru-Customer.apk
#   sh scripts/build-android.sh vendor     → ~/Desktop/ConnectGuru-Vendor.apk
# android/ is generated from app.config.js, so it is regenerated for the chosen app first.
# Optional: ABI=arm64-v8a builds for one phone CPU type only (much faster, less disk) — for testing.
set -e
VARIANT="${1:-customer}"
case "$VARIANT" in customer|vendor) ;; *) echo "Usage: $0 customer|vendor"; exit 1 ;; esac
cd "$(dirname "$0")/.."
export APP_VARIANT="$VARIANT"
npx expo prebuild --clean --platform android --no-install
(cd android && ./gradlew assembleRelease -q ${ABI:+-PreactNativeArchitectures=$ABI})
NAME=$(echo "$VARIANT" | awk '{print toupper(substr($0,1,1)) substr($0,2)}')
cp android/app/build/outputs/apk/release/app-release.apk "$HOME/Desktop/ConnectGuru-$NAME.apk"
echo "Built $HOME/Desktop/ConnectGuru-$NAME.apk"
