package app.tally.timersignal

import android.util.Log

internal const val LOG_TAG = "TallySignal"

/** What failed where no caller waits for an answer: the log has it, and the app too while it runs. */
internal object SignalFailures {
  @Volatile
  var listener: ((detail: String) -> Unit)? = null

  fun tell(what: String, cause: Throwable?) {
    Log.e(LOG_TAG, what, cause)
    listener?.invoke(if (cause == null) what else "$what: $cause")
  }
}
