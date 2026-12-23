#!/usr/bin/env bash
# Builds the signed "Paseo DKE" APK (arm64): scripts/build-apk-dke.sh [build-of-the-day]
# Date-based versionCode, so every build installs over the previous one.
set -euo pipefail
cd "$(dirname "$0")/.."
base=$(node -p "require('./packages/app/package.json').version.split('-')[0]")
export APP_VARIANT=dke PASEO_ANDROID_NIGHTLY=1
export PASEO_NIGHTLY_VERSION="$base-nightly.$(date +%Y%m%d).${1:-1}"
PASEO_NIGHTLY_COMMIT=$(git rev-parse HEAD); export PASEO_NIGHTLY_COMMIT
export JAVA_HOME="${JAVA_HOME:-/Applications/Android Studio.app/Contents/jbr/Contents/Home}"
export GOOGLE_SERVICES_FILE_DKE="${GOOGLE_SERVICES_FILE_DKE:-$HOME/.config/paseo-dke-signing/google-services.json}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
[ -z "$(git status --porcelain)" ] || { echo "Commit dulu: APK harus bisa dilacak ke satu commit." >&2; exit 1; }
npm run build:app-deps
(cd packages/app && npx expo prebuild --platform android --no-install --clean)
# Gradle does not track Metro's environment, so the JS bundle is always rebuilt.
(cd packages/app/android && ./gradlew :app:assembleRelease --no-daemon --max-workers=4 \
  -PreactNativeArchitectures=arm64-v8a -x lint -x lintVitalAnalyzeRelease -x lintVitalRelease \
  -x generateReleaseLintModel -x generateReleaseLintVitalModel)
mkdir -p artifacts
out="artifacts/paseo-dke-$PASEO_NIGHTLY_VERSION.apk"
cp packages/app/android/app/build/outputs/apk/release/app-release.apk "$out"
echo "$out"
