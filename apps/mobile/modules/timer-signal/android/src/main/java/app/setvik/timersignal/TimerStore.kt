package app.setvik.timersignal

import android.content.Context
import app.setvik.nativeshared.KeptFile
import app.setvik.nativeshared.SignalFailures

private const val FILE = "timer-signal"
private const val HEARD_UNTIL = "heardUntil"

/**
 * What outlives the process (docs/knowledge-map/decisions/workout-screen.md, "How the signals of a timer are
 * played"): the timer that was told last, which the service goes on with after Android killed it, and the last
 * moment that was heard, which the app asks for. Neither is the user's data.
 */
internal class TimerStore(context: Context) {
  /** The timer that was left with signals to come; without one that can be read no signal comes. */
  val timer =
    KeptFile(context, FILE, FollowedTimer::class.java, "the timer that was left cannot be read")
  private val heard = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  /** The time a signal was told for, not the one it came at. */
  var heardUntil: Long
    get() = heard.getLong(HEARD_UNTIL, 0)
    set(at) {
      // Before anything else: the process may be killed at any time.
      if (!heard.edit().putLong(HEARD_UNTIL, at).commit()) {
        SignalFailures.tell("a signal that came is not remembered", "commit() returned false")
      }
    }
}
