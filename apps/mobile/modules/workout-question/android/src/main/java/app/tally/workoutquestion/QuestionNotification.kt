package app.tally.workoutquestion

import android.app.Notification
import android.content.Context
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import app.tally.nativeshared.openingScreen
import app.tally.nativeshared.signOf

private const val CHANNEL_ID = "forgotten-workout"

/**
 * One notice of the question with its two buttons (requirements 5.8). The channel may be heard, and its name
 * follows the language of the app. The lock screen shows it whole, so that «Продолжить» is there: it names no
 * more than a time.
 */
internal fun questionNotification(
  context: Context,
  question: FollowedQuestion,
  notice: FollowedNotice,
  isSilent: Boolean
): Notification {
  NotificationManagerCompat.from(context).createNotificationChannel(
    NotificationChannelCompat.Builder(CHANNEL_ID, NotificationManagerCompat.IMPORTANCE_DEFAULT)
      .setName(question.channelName)
      .build()
  )
  return NotificationCompat.Builder(context, CHANNEL_ID)
    .setSmallIcon(signOf(context))
    .setContentText(notice.text)
    .setStyle(NotificationCompat.BigTextStyle().bigText(notice.text))
    .setWhen(notice.at)
    .setShowWhen(true)
    .setContentIntent(openingScreen(context, notice.url))
    .addAction(0, question.continueLabel, AnswerService.answering(context, question))
    .addAction(0, question.endLabel, openingScreen(context, question.endUrl))
    .setCategory(NotificationCompat.CATEGORY_REMINDER)
    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
    .setSilent(isSilent)
    .build()
}
