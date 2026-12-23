const { withAppBuildGradle } = require("expo/config-plugins");

// Expo's template signs release builds with the public debug key, so anyone could sign an "update".
// Gradle reads DKE's key from PASEO_DKE_SIGNING_DIR; the password never enters the generated file.
const SIGNING_CONFIG = `signingConfigs {
        dke {
            def signingDir = new File(System.getenv("PASEO_DKE_SIGNING_DIR") ?: "\${System.getProperty('user.home')}/.config/paseo-dke-signing")
            storeFile new File(signingDir, "release.keystore")
            storePassword new File(signingDir, "password").text.trim()
            keyAlias "paseo-dke"
            keyPassword storePassword
        }`;
// Google Play compresses its downloads; our feed serves the APK as it is. Packing the libraries and
// dex halves it, and Android unpacks them once, at install. The JS bundle stays unpacked, because
// it would be unpacked into memory at every start.
const PACKAGING = `
android.packagingOptions.jniLibs.useLegacyPackaging = true
android.packagingOptions.dex.useLegacyPackaging = true
`;
const RELEASE_DEBUG_SIGNING =
  /(release \{(?:\s*\/\/[^\n]*\n)*\s*signingConfig signingConfigs\.)debug/;

function applyDkeBuild(gradle) {
  if (gradle.includes('keyAlias "paseo-dke"')) return gradle;
  if (!gradle.includes("signingConfigs {") || !RELEASE_DEBUG_SIGNING.test(gradle)) {
    throw new Error("Could not find the release signing config to replace with DKE's key");
  }
  return (
    gradle
      .replace("signingConfigs {", () => SIGNING_CONFIG)
      .replace(RELEASE_DEBUG_SIGNING, "$1dke") + PACKAGING
  );
}

function withAndroidDkeBuild(config) {
  return withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = applyDkeBuild(modConfig.modResults.contents);
    return modConfig;
  });
}

module.exports = withAndroidDkeBuild;
