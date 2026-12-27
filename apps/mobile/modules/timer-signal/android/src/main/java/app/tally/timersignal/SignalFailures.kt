package app.tally.timersignal

import android.util.Log

internal const val LOG_TAG = "TallySignal"

/** What failed where no caller waits for an answer: the log has it, and the app too while it runs. */
internal object SignalFailures {
  @Volatile
  var listener: ((operation: String, cause: String) -> Unit)? = null

  /** `operation`: a constant text, which reports tell failures apart by; what differs goes into the cause. */
  fun tell(operation: String, cause: Any) {
    Log.e(LOG_TAG, "$operation: $cause", cause as? Throwable)
    listener?.invoke(operation, cause.toString())
  }
}
