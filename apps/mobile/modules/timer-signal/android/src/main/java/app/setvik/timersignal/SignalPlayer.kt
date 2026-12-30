package app.setvik.timersignal

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import android.os.Vibrator
import androidx.annotation.RawRes
import androidx.core.content.ContextCompat
import app.setvik.nativeshared.SignalFailures

/** The one owner of how a signal of the timer feels and sounds (requirements 5.4). */
internal enum class Signal(
  /** Its name in what JavaScript tells: `SIGNAL` in packages/shared/src/model/constants.ts. */
  val told: String,
  /** In ms: a pause, a vibration, a pause, a vibration… */
  val vibration: LongArray,
  @param:RawRes val sound: Int
) {
  /** One of the three before a set starts. */
  SHORT("short", longArrayOf(0, 80), R.raw.signal_short),

  /** The long one, when a set starts. */
  START("start", longArrayOf(0, 300), R.raw.signal_start),

  /** The one at the end of a set and of a rest. */
  END("end", longArrayOf(0, 200, 100, 300), R.raw.signal_end)
}

/** What plays may leave the phone a little after its length has passed: nothing is cut off. */
private const val TAIL_MS = 300L

/**
 * An alarm: a phone set to silent does not mute it, and neither does a notification channel. No audio focus
 * is asked for, so the music of the user goes on.
 */
private val AS_ALARM = AudioAttributes.Builder()
  .setUsage(AudioAttributes.USAGE_ALARM)
  .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
  .build()

/** Plays one signal at a time, by vibration or by sound; every play ends. Used on the main thread. */
internal class SignalPlayer(private val context: Context) {
  private val handler = Handler(Looper.getMainLooper())
  private var sounding: MediaPlayer? = null

  var isPlaying = false
    private set

  /**
   * Whether it began. `onEnd` hears of a signal that ran out or failed, not of one that was stopped or had to
   * make room for another.
   */
  fun play(signal: Signal, withSound: Boolean, onEnd: () -> Unit = {}): Boolean {
    stop()
    isPlaying = true
    val lengthMs = try {
      if (withSound) sound(signal) else vibrate(signal)
    } catch (error: Exception) {
      SignalFailures.tell("a signal did not play", error)
      null
    }
    handler.postDelayed({
      stop()
      onEnd()
    }, (lengthMs ?: 0) + TAIL_MS)
    return lengthMs != null
  }

  fun stop() {
    handler.removeCallbacksAndMessages(null)
    if (isPlaying) vibrator()?.cancel()
    sounding?.release()
    sounding = null
    isPlaying = false
  }

  private fun vibrator(): Vibrator? = ContextCompat.getSystemService(context, Vibrator::class.java)

  // The one call every supported version of Android has; the newer ones do the same under another name.
  @Suppress("DEPRECATION")
  private fun vibrate(signal: Signal): Long {
    checkNotNull(vibrator()).vibrate(signal.vibration, -1, AS_ALARM)
    return signal.vibration.sum()
  }

  private fun sound(signal: Signal): Long {
    val session = AudioManager.AUDIO_SESSION_ID_GENERATE
    val player = checkNotNull(MediaPlayer.create(context, signal.sound, AS_ALARM, session))
    sounding = player
    player.setOnErrorListener { _, what, extra ->
      SignalFailures.tell("a sound stopped", "error $what, $extra")
      true
    }
    player.start()
    return player.duration.toLong()
  }
}
