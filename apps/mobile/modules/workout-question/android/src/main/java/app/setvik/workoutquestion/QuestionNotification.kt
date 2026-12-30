package app.setvik.workoutquestion

import android.app.Notification
import android.content.Context
import androidx.core.app.NotificationCompat
import app.setvik.nativeshared.NotificationPlace
import app.setvik.nativeshared.openingScreen

/**
 * One notice of the question with its two buttons (requirements 5.8). The lock screen shows it whole, so that
 * «Продолжить» is there: it names no more than a time.
 */
internal fun questionNotification(
  context: Context,
  question: FollowedQuestion,
  notice: FollowedNotice,
  isSilent: Boolean
): Notification {
  return NotificationPlace.ForgottenWorkout.builder(context, question.channelName)
    .setContentTitle(notice.title)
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
