package app.tally.workoutquestion

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import app.tally.nativeshared.KeptFile
import app.tally.nativeshared.LOG_TAG
import app.tally.nativeshared.SignalFailures

/** Another than the one of the timer: both may stand. */
private const val NOTIFICATION_ID = 2
private const val FILE = "workout-question"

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
    // The user is in the app: nothing rings.
    show(context, kept, isSilent = true, isWiped = false)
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
      show(context, kept, isSilent = kept.shownAt != 0L, isWiped)
      wakeAtNext(context, kept.question)
    } catch (error: Exception) {
      SignalFailures.tell("the question of a workout did not go on", error)
    }
  }

  /** Shows the last notice whose moment has come; before the first of them, as after the clock was set back, none. */
  private fun show(context: Context, kept: KeptQuestion, isSilent: Boolean, isWiped: Boolean) {
    val now = System.currentTimeMillis()
    val due = kept.question.notices.lastOrNull { it.at <= now }
    if (due == null) {
      notifications(context).cancel(NOTIFICATION_ID)
      if (kept.shownAt != 0L) store(context).save(kept.withShown(0))
      return
    }
    val stands = notifications(context).activeNotifications.any { it.id == NOTIFICATION_ID }
    // The user may have swiped it away; one that stands is written again, in the language and the clock of now.
    if (due.at == kept.shownAt && !stands && !isWiped) return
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
    // Inexact: no permission is needed, and late is harmless, since the pause is counted from the rows.
    alarms(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.at, waking(context))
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
