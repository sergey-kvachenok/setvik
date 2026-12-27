package app.tally.timersignal

import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat

private const val LINE = "line"
private const val DUE_AT = "dueAt"

/** A signal that comes later than this says nothing any more, so it does not come. */
private const val LATE_MS = 10_000L

private val FOREGROUND_TYPE =
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
  } else {
    0
  }

private fun notifications(context: Context): NotificationManager =
  checkNotNull(ContextCompat.getSystemService(context, NotificationManager::class.java))

/**
 * Holds the line of the rest that runs and signals its end (docs/knowledge-map/decisions/workout-screen.md,
 * "How the end of a rest is signalled"). It is in the foreground and keeps the processor awake from the start of
 * a rest to the end of its signal; then it goes and leaves the line.
 */
internal class RestSignalService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val player by lazy { SignalPlayer(this) }
  private val awake by lazy {
    checkNotNull(ContextCompat.getSystemService(this, PowerManager::class.java))
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tally:rest")
      .apply { setReferenceCounted(false) }
  }

  /** What was told last, and the start that told it. */
  private var line: RestLine? = null
  private var lastStart = 0

  /** Whether the signal of that rest is still to come. */
  private var isWaiting = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    lastStart = startId
    val next = intent?.let { IntentCompat.getSerializableExtra(it, LINE, RestLine::class.java) }
    if (next == null) {
      stopSelf(startId)
      return START_NOT_STICKY
    }
    // The same end again: another language or signal. What waits, or sounds just now, goes on.
    if (next.endsAt != line?.endsAt) wait(next, intent.getLongExtra(DUE_AT, 0))
    line = next
    when {
      isWaiting -> hold(next)
      else -> {
        showOver(next)
        if (!player.isPlaying) leave()
      }
    }
    // After a killed process the system starts the service again with what it was told.
    return START_REDELIVER_INTENT
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    player.stop()
    awake.release()
    super.onDestroy()
  }

  /** `dueAt` is of the clock that no setting of the phone moves. */
  private fun wait(next: RestLine, dueAt: Long) {
    handler.removeCallbacksAndMessages(null)
    isWaiting = next.isSignalled
    if (!isWaiting) return
    val left = dueAt - SystemClock.elapsedRealtime()
    awake.acquire(left.coerceAtLeast(0) + LATE_MS)
    handler.postDelayed({ end(dueAt) }, left)
  }

  private fun hold(next: RestLine) = withoutLosingSignal("the rest is not held in the foreground") {
    val notification = restNotification(this, next, isOver = false)
    ServiceCompat.startForeground(this, REST_NOTIFICATION_ID, notification, FOREGROUND_TYPE)
  }

  private fun end(dueAt: Long) {
    val told = line ?: return
    isWaiting = false
    showOver(told)
    val late = SystemClock.elapsedRealtime() - dueAt
    Log.i(LOG_TAG, "a rest is over, noticed $late ms late")
    if (late > LATE_MS) return leave()
    // A rest that was told while the signal played waits here.
    player.play(Signal.END, told.withSound) { if (!isWaiting) leave() }
  }

  /** Without the permission for notifications the system leaves the line out. */
  private fun showOver(told: RestLine) = withoutLosingSignal("the line does not say that the rest is over") {
    notifications(this).notify(REST_NOTIFICATION_ID, restNotification(this, told, isOver = true))
  }

  /** A line that fails is reported; the signal still comes, for as long as the process lives. */
  private inline fun withoutLosingSignal(failure: String, show: () -> Unit) {
    try {
      show()
    } catch (error: Exception) {
      SignalFailures.tell(failure, error)
    }
  }

  private fun leave() {
    awake.release()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_DETACH)
    stopSelf(lastStart)
  }

  companion object {
    fun follow(context: Context, line: RestLine) {
      val left = line.endsAt - System.currentTimeMillis()
      context.startService(
        Intent(context, RestSignalService::class.java)
          .putExtra(LINE, line)
          .putExtra(DUE_AT, SystemClock.elapsedRealtime() + left.coerceAtLeast(0))
      )
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, RestSignalService::class.java))
      notifications(context).cancel(REST_NOTIFICATION_ID)
    }
  }
}
