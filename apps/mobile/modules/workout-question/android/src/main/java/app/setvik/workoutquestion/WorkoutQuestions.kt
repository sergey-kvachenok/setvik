package app.setvik.workoutquestion

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import app.setvik.nativeshared.KeptFile
import app.setvik.nativeshared.LOG_TAG
import app.setvik.nativeshared.NotificationPlace
import app.setvik.nativeshared.SignalFailures

/** Another than the one of the timer: both may stand. */
private val NOTIFICATION_ID = NotificationPlace.ForgottenWorkout.id
private const val FILE = "workout-question"

/**
 * An inexact alarm comes up to three quarters of its time late, and does when nothing else wakes the phone: 30
 * minutes would be 52, and the question would be gone, with the pause in its stead. So the phone is woken on the
 * way, each time at the latest at the moment it waits for. Seen on Android 16. In deep idle Android limits how often such
 * an alarm comes; on Android 8–11, about one in 9 minutes, the question may still be lost, and the pause comes alone.
 */
private const val HELD_BACK = 1.75

/** So near to the moment the alarm is set for it, and may be three quarters of this late. */
private const val LAST_STEP_MS = 3 * 60_000L

/**
 * Holds the question of a forgotten workout until its moment (docs/knowledge-map/decisions/workout-screen.md, "How a
 * forgotten workout is asked about"). It knows no workout and no rule: only the texts and the moments it was told.
 * All of it is in a file, so each step goes the same way with the process that was told and with a new one.
 */
internal object WorkoutQuestions {
  private fun store(context: Context) =
    KeptFile(
      context,
      FILE,
      KeptQuestion::class.java,
      "the question that was left cannot be read"
    )

  private fun notifications(context: Context) = NotificationManagerCompat.from(context)

  /** The question in the place of the one before; what was shown of the same question stays as it is. */
  @Synchronized
  fun follow(context: Context, question: FollowedQuestion) {
    val before = store(context).read()?.takeIf { it.question.about == question.about }
    if (before == null) notifications(context).cancel(NOTIFICATION_ID)
    val kept = KeptQuestion(question, before?.shownAt ?: 0)
    store(context).save(kept)
    // One that stands is written again, in the language and the clock of now; one swiped away is not. The user
    // is in the app: nothing rings.
    val stands = notifications(context).activeNotifications.any { it.id == NOTIFICATION_ID }
    show(context, kept, isSilent = true, isAgain = stands)
    wakeAtNext(context, question)
  }

  @Synchronized
  fun stop(context: Context) {
    store(context).clear()
    alarms(context).cancel(waking(context))
    notifications(context).cancel(NOTIFICATION_ID)
  }

  /** By itself, without the app. `isWiped`: the phone has taken the notifications away, and not the user. */
  @Synchronized
  fun goOn(context: Context, isWiped: Boolean) {
    try {
      val kept = store(context).read() ?: return
      // One question rings once: the pause that takes its place does not, but for a question that never came.
      show(context, kept, isSilent = kept.shownAt != 0L, isAgain = isWiped)
      wakeAtNext(context, kept.question)
    } catch (error: Exception) {
      SignalFailures.tell("the question of a workout did not go on", error)
    }
  }

  /**
   * Shows the last notice whose moment has come, the one that was shown last only if `isAgain`; before the first of
   * them, as after the clock was set back, none.
   */
  private fun show(context: Context, kept: KeptQuestion, isSilent: Boolean, isAgain: Boolean) {
    val now = System.currentTimeMillis()
    val due = kept.question.notices.lastOrNull { it.at <= now }
    if (due == null) {
      notifications(context).cancel(NOTIFICATION_ID)
      if (kept.shownAt != 0L) store(context).save(kept.withShown(0))
      return
    }
    if (due.at == kept.shownAt && !isAgain) return
    if (!notifications(context).areNotificationsEnabled()) return
    if (due.at != kept.shownAt) Log.i(LOG_TAG, "a question of ${due.at}, noticed ${now - due.at} ms late")
    val notification = questionNotification(context, kept.question, due, isSilent)
    notifications(context).notify(NOTIFICATION_ID, notification)
    if (due.at != kept.shownAt) store(context).save(kept.withShown(due.at))
  }

  private fun wakeAtNext(context: Context, question: FollowedQuestion) {
    val now = System.currentTimeMillis()
    val next = question.notices.firstOrNull { it.at > now }
    if (next == null) return alarms(context).cancel(waking(context))
    // Woken on the way, nothing is due and the next alarm is set (goOn).
    val left = next.at - now
    val at = if (left > LAST_STEP_MS) now + (left / HELD_BACK).toLong() else next.at
    Log.i(LOG_TAG, "waits for a question of ${next.at}, woken at $at")
    // Inexact: no permission is needed, and late is harmless, since the pause is counted from the rows.
    alarms(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, waking(context))
  }

  private fun alarms(context: Context): AlarmManager =
    checkNotNull(ContextCompat.getSystemService(context, AlarmManager::class.java))

  private fun waking(context: Context): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, QuestionReceiver::class.java),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
}
