package com.track.privacy

import android.app.Activity
import android.os.Build
import android.os.Bundle
import expo.modules.core.interfaces.ReactActivityLifecycleListener
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Android 13 and later can leave an app's content out of recent apps without blocking screenshots. */
internal val canHideRecents = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU

/** Set before the first screen is drawn, for as long as the activity exists. */
internal class HideRecentsListener : ReactActivityLifecycleListener {
  override fun onCreate(activity: Activity?, savedInstanceState: Bundle?) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      activity?.setRecentsScreenshotEnabled(false)
    }
  }
}

class TrackPrivacyModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TrackPrivacy")

    /** False on Android 12 and older: there only blocking screenshots hides the preview. */
    Constant("recentsHidden") { canHideRecents }
  }
}
