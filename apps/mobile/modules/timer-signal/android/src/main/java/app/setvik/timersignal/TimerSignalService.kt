package app.setvik.timersignal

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
import app.setvik.nativeshared.LOG_TAG
import app.setvik.nativeshared.NotificationPlace
import app.setvik.nativeshared.SignalFailures

/** A signal that comes later than this says nothing any more, so it does not come. */
private const val LATE_MS = 10_000L

/** The same of a short one: it says that a second is left. */
private const val SHORT_LATE_MS = 500L

/** The app asks of the long one and of the end whether they came: they begin and end a set. */
private val FollowedSignal.isRemembered: Boolean get() = signal != Signal.SHORT.told

private val FOREGROUND_TYPE =
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
  } else {
    0
  }

private fun notifications(context: Context): NotificationManager =
  checkNotNull(ContextCompat.getSystemService(context, NotificationManager::class.java))

/**
 * Plays the signals of the timer that runs and holds its line (docs/knowledge-map/decisions/workout-screen.md,
 * "How the signals of a timer are played"). It is in the foreground and keeps the processor awake to the end of
 * the last signal; then it goes and leaves the line. It knows no set and no rest: only the moments it was told.
 *
 * The app tells it on another thread, and Android delivers that later on the main one. So each step asks first
 * whether it is out of date, under the lock that the app tells under: after a stop nothing sounds and no line
 * comes back.
 */
internal class TimerSignalService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val player by lazy { SignalPlayer(this) }
  private val store by lazy { TimerStore(this) }
  private val awake by lazy {
    checkNotNull(ContextCompat.getSystemService(this, PowerManager::class.java))
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "setvik:timer")
      .apply { setReferenceCounted(false) }
  }

  private var timer: FollowedTimer? = null
  private var lastStart = 0

  /** What is shown; null: nothing of this timer yet. */
  private var shown: FollowedLine? = null

  /** The clock of the phone when that of `elapsedRealtime`, which no setting moves, was at 0. */
  private var clockAtZero = 0L

  /** Every signal up to here came, or was passed by. */
  private var passedUntil = 0L

  private fun now(): Long = clockAtZero + SystemClock.elapsedRealtime()

  override fun onBind(intent: Intent?): IBinder? = null

  /** After it killed the process Android starts the service again, and says nothing of what it did. */
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int = synchronized(Companion) {
    lastStart = startId
    val next = told ?: store.timer.read()
    if (next == null) {
      stopSelf(startId)
      return START_NOT_STICKY
    }
    told = next
    timer = next
    shown = null
    clockAtZero = System.currentTimeMillis() - SystemClock.elapsedRealtime()
    passedUntil = maxOf(passedUntil, store.heardUntil).coerceAtMost(now())
    next.signals.lastOrNull()?.let { awake.acquire((it.at - now()).coerceAtLeast(0) + LATE_MS) }
    goOn()
    START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    player.stop()
    awake.release()
    // The system may still have held the line for the service when the app cancelled it.
    synchronized(Companion) { if (told == null) cancelLine(this) }
    super.onDestroy()
  }

  /** Plays what is due, shows what runs, and waits for what comes next; without anything to come it leaves. */
  private fun goOn(): Unit = synchronized(Companion) {
    handler.removeCallbacksAndMessages(null)
    val timer = timer
    // Another timer was told, or none, and that comes next.
    if (timer == null || timer !== told) return
    val now = now()
    val due = timer.signals.filter { it.at > passedUntil && it.at <= now }
    if (due.any { it.isRemembered && now - it.at > LATE_MS }) return breakOff()
    due.lastOrNull()?.let {
      passedUntil = it.at
      play(due.lastOrNull { one -> one.isRemembered } ?: it, now)
    }
    val nextAt = timer.signals.firstOrNull { it.at > now }?.at
    show(timer, now, isLast = nextAt == null && !player.isPlaying)
    when {
      nextAt != null -> handler.postDelayed(::goOn, nextAt - now())
      !player.isPlaying -> leave()
    }
  }

  /** One signal at a time: the newest takes the place of what still sounds. */
  private fun play(due: FollowedSignal, now: Long) {
    val late = now - due.at
    Log.i(LOG_TAG, "${due.signal} of ${due.at}, noticed $late ms late")
    if (!due.isRemembered && late > SHORT_LATE_MS) return
    val signal = Signal.entries.firstOrNull { it.told == due.signal }
    if (signal == null) return SignalFailures.tell("a signal is not known", due.signal)
    val hasPlayed = player.play(signal, timer?.withSound == true, ::goOn)
    if (hasPlayed && due.isRemembered) store.heardUntil = due.at
  }

  /** The line changes with the signals: what runs begins and ends with one. */
  private fun show(timer: FollowedTimer, now: Long, isLast: Boolean) {
    val line = timer.lineAt(now)
    if (line == null || line === shown) return
    // Without a text no timer runs: the line of the one before stays until its signal has played.
    if (line.text == null) return
    shown = line
    val notification = timerNotification(this, timer, line)
    withoutLosingSignal {
      if (isLast) {
        notifications(this).notify(NotificationPlace.Timer.id, notification)
      } else {
        ServiceCompat.startForeground(this, NotificationPlace.Timer.id, notification, FOREGROUND_TYPE)
      }
    }
  }

  /**
   * A line that fails is reported; the signals still come, for as long as the process lives. Without the
   * permission for notifications the system leaves the line out.
   */
  private inline fun withoutLosingSignal(show: () -> Unit) {
    try {
      show()
    } catch (error: Exception) {
      SignalFailures.tell("the line of the timer is not shown", error)
    }
  }

  /** The process was away for too long: what follows a signal that did not come does not come either. */
  private fun breakOff() {
    Log.i(LOG_TAG, "a signal was missed, and no other comes")
    timer = null
    leave()
  }

  private fun leave() {
    val isShown = timer?.lineAt(now())?.text != null
    store.timer.clear()
    awake.release()
    val keep = if (isShown) ServiceCompat.STOP_FOREGROUND_DETACH else ServiceCompat.STOP_FOREGROUND_REMOVE
    ServiceCompat.stopForeground(this, keep)
    if (!isShown) cancelLine(this)
    stopSelf(lastStart)
  }

  companion object {
    /** The timer that was told last; null: none runs, or Android started a killed process again. */
    private var told: FollowedTimer? = null

    private fun cancelLine(context: Context) = notifications(context).cancel(NotificationPlace.Timer.id)

    @Synchronized
    fun follow(context: Context, timer: FollowedTimer) {
      val now = System.currentTimeMillis()
      timer.signals = timer.signals.filter { it.at > now - LATE_MS }
      val store = TimerStore(context)
      // The clock was set back: that moment is still to come.
      if (store.heardUntil > now) store.heardUntil = 0
      try {
        store.timer.save(timer)
      } catch (error: Exception) {
        // The signals come all the same, for as long as the process lives; the timer that was left before is
        // not to be played in the place of this one.
        store.timer.clear()
        SignalFailures.tell("the timer is not kept for a killed process", error)
      }
      told = timer
      context.startService(Intent(context, TimerSignalService::class.java))
    }

    @Synchronized
    fun stop(context: Context) {
      told = null
      TimerStore(context).timer.clear()
      context.stopService(Intent(context, TimerSignalService::class.java))
      cancelLine(context)
      Log.i(LOG_TAG, "no timer")
    }

    /** Whether the signal told for `at`, which has passed, came; null: it still may. */
    @Synchronized
    fun hasSounded(context: Context, at: Long): Boolean? {
      val now = System.currentTimeMillis()
      val store = TimerStore(context)
      return when {
        store.heardUntil in at..now -> true
        now - at <= LATE_MS && store.timer.isThere -> null
        else -> false
      }
    }
  }
}
