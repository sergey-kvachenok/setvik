package app.setvik.nativeshared

import android.util.Log

/** Of every line this app's own code writes to the phone's log. */
const val LOG_TAG = "SetvikSignal"

/**
 * What failed where no caller waits for an answer: the log has it, and the app too while it runs
 * (`onFailure` of timer-signal, which tells of all the native modules).
 */
object SignalFailures {
  @Volatile
  var listener: ((operation: String, cause: String) -> Unit)? = null

  /** `operation`: a constant text, which reports tell failures apart by; what differs goes into the cause. */
  fun tell(operation: String, cause: Any) {
    Log.e(LOG_TAG, "$operation: $cause", cause as? Throwable)
    listener?.invoke(operation, cause.toString())
  }
}
