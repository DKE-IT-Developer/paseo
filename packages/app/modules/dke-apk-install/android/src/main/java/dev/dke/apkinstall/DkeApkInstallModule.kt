package dev.dke.apkinstall

import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Hands a downloaded APK to Android's installer, which checks its signature and asks the user. */
class DkeApkInstallModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DkeApkInstall")
    Function("install") { contentUri: String ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      activity.startActivity(
        Intent(Intent.ACTION_VIEW)
          .setDataAndType(Uri.parse(contentUri), "application/vnd.android.package-archive")
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
      )
    }
  }
}
