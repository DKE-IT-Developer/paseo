const withAndroidDkeSigning = require("./plugins/with-android-dke-signing");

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
    android: {
      ...android,
      package: "dev.dke.paseo",
      permissions: [...android.permissions, "android.permission.REQUEST_INSTALL_PACKAGES"],
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    plugins: [...config.plugins, withAndroidDkeSigning],
    extra: {
      ...config.extra,
      dkeUpdateFeed: process.env.PASEO_DKE_UPDATE_FEED || "https://ftp.dke.dev/paseo-apk/",
    },
  };
};
