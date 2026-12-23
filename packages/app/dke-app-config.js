const withAndroidDkeBuild = require("./plugins/with-android-dke-build");

// Our own Expo project, so devices never register for push under upstream's.
const EXPO_PROJECT = {
  id: "6829837b-042f-415f-b707-181ba0ad9f41",
  owner: "rheynodkes-team",
};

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
    owner: EXPO_PROJECT.owner,
    android: {
      ...android,
      package: "dev.dke.paseo",
      permissions: [...android.permissions, "android.permission.REQUEST_INSTALL_PACKAGES"],
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    plugins: [...config.plugins, withAndroidDkeBuild],
    extra: {
      ...config.extra,
      eas: { projectId: EXPO_PROJECT.id },
      dkeUpdateFeed: process.env.PASEO_DKE_UPDATE_FEED || "https://paseo-apk.dke.dev/",
    },
  };
};
