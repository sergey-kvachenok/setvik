package app.setvik.timersignal

import android.Manifest
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.os.bundleOf
import app.setvik.nativeshared.SignalFailures
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val FAILURE_EVENT = "onFailure"

/** What the app asks of the signals: `TimerSignal` in apps/mobile/src/lib/timer-signal/timer-signal.ts. */
class TimerSignalModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()
  private val example by lazy { SignalPlayer(context) }

  override fun definition() = ModuleDefinition {
    Name("TimerSignal")
    Events(FAILURE_EVENT)

    OnCreate {
      SignalFailures.listener = { operation, cause ->
        sendEvent(FAILURE_EVENT, bundleOf("operation" to operation, "cause" to cause))
      }
    }
    OnDestroy {
      SignalFailures.listener = null
    }

    Function("follow") { timer: FollowedTimer -> TimerSignalService.follow(context, timer) }
    Function("stop") { TimerSignalService.stop(context) }
    Function("hasSounded") { at: Long -> TimerSignalService.hasSounded(context, at) }
    Function("playExample") { withSound: Boolean ->
      Handler(Looper.getMainLooper()).post { example.play(Signal.START, withSound) }
      Unit
    }
    AsyncFunction("askForNotificationsOnce") { promise: Promise -> askForNotificationsOnce(promise) }
  }

  /** Answers whether they were allowed just now. Expo remembers that the app has asked. */
  private fun askForNotificationsOnce(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || appContext.currentActivity == null) {
      return promise.resolve(false)
    }
    val permission = Manifest.permission.POST_NOTIFICATIONS
    val permissions = appContext.permissions ?: throw Exceptions.PermissionsModuleNotFound()
    permissions.getPermissions({ known ->
      if (known[permission]?.status != PermissionsStatus.UNDETERMINED) {
        promise.resolve(false)
      } else {
        permissions.askForPermissions({ answer ->
          promise.resolve(answer[permission]?.status == PermissionsStatus.GRANTED)
        }, permission)
      }
    }, permission)
  }
}
