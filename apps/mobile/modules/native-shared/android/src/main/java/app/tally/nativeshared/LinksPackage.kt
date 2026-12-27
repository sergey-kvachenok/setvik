package app.tally.nativeshared

import android.app.Activity
import android.app.Application
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.core.app.OnNewIntentProvider
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

/**
 * Each link of a notification is followed once, by an app that was killed too. Android makes the activity of a
 * killed app anew with the link it was first opened by, and hands the new one over beside that. Expo drops what
 * comes before it has loaded the app (`ReactActivityDelegateWrapper.onNewIntent`), and JavaScript then asks only
 * for the first (`Linking.getInitialURL`): the tap would do nothing, or an earlier one would be done again.
 */
class LinksPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context?): List<ApplicationLifecycleListener> =
    listOf(object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) =
        application.registerActivityLifecycleCallbacks(NewestLink)
    })
}

/** Leaves in the intent of an activity the link that JavaScript is to follow, and no other. */
private object NewestLink : Application.ActivityLifecycleCallbacks {
  /** Android 10 and later; before it an old link may be followed again. */
  override fun onActivityPreCreated(activity: Activity, savedInstanceState: Bundle?) {
    if (savedInstanceState != null) activity.intent = Intent(activity.intent).setData(null)
  }

  override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) {
    (activity as? OnNewIntentProvider)?.addOnNewIntentListener { activity.intent = it }
  }

  override fun onActivityStarted(activity: Activity) = Unit

  override fun onActivityResumed(activity: Activity) = Unit

  override fun onActivityPaused(activity: Activity) = Unit

  override fun onActivityStopped(activity: Activity) = Unit

  override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit

  override fun onActivityDestroyed(activity: Activity) = Unit
}
