package app.tally.timersignal

import android.content.Context
import android.util.AtomicFile
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.ObjectInputStream
import java.io.ObjectOutputStream

private const val FILE = "timer-signal"
private const val HEARD_UNTIL = "heardUntil"

/**
 * What outlives the process (docs/knowledge-map/decisions/workout-screen.md, "How the signals of a timer are
 * played"): the timer that was told last, which the service goes on with after Android killed it, and the last
 * moment that was heard, which the app asks for. Neither is the user's data.
 */
internal class TimerStore(private val context: Context) {
  private val file = AtomicFile(File(context.noBackupFilesDir, FILE))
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

  /** Whether a timer was left with signals to come. */
  val hasTimer: Boolean get() = file.baseFile.exists()

  fun save(timer: FollowedTimer) {
    val bytes = ByteArrayOutputStream()
    ObjectOutputStream(bytes).use { it.writeObject(timer) }
    val stream = file.startWrite()
    try {
      stream.write(bytes.toByteArray())
      file.finishWrite(stream)
    } catch (error: Exception) {
      file.failWrite(stream)
      throw error
    }
  }

  /** Null: there is none, or it cannot be read, as after an update of the app; then no signal comes. */
  fun read(): FollowedTimer? {
    if (!hasTimer) return null
    return try {
      ObjectInputStream(file.openRead()).use { it.readObject() as FollowedTimer }
    } catch (error: Exception) {
      SignalFailures.tell("the timer that was left cannot be read", error)
      clear()
      null
    }
  }

  fun clear() = file.delete()
}
