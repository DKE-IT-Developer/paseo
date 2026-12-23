const withAndroidDkeSigning = require("./plugins/with-android-dke-signing");

// Our own Expo project for push. While it is null the app skips push registration instead of
// registering devices under upstream's project.
const EXPO_PROJECT = null;

/**
 * "Paseo DKE": its own package, signing key and update feed. Build it with the Nightly version
 * scheme (PASEO_ANDROID_NIGHTLY=1), whose date-based versionCode always rises.
 */
module.exports = function withDkeVariant(config) {
  if (process.env.APP_VARIANT !== "dke") return config;
  const { googleServicesFile: _upstreamFirebase, ...android } = config.android;
  const googleServicesFile = process.env.GOOGLE_SERVICES_FILE_DKE;
  return {
    ...config,
    name: "Paseo DKE",
    owner: EXPO_PROJECT?.owner,
    android: {
      ...android,
      package: "dev.dke.paseo",
      permissions: [...android.permissions, "android.permission.REQUEST_INSTALL_PACKAGES"],
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    plugins: [...config.plugins, withAndroidDkeSigning],
    extra: {
      ...config.extra,
      eas: { projectId: EXPO_PROJECT?.id },
      dkeUpdateFeed: process.env.PASEO_DKE_UPDATE_FEED || "https://paseo-apk.dke.dev/",
    },
  };
};
