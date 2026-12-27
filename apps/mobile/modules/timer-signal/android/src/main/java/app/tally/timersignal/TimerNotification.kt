package app.tally.timersignal

import android.app.Notification
import android.content.Context
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import app.tally.nativeshared.openingScreen
import app.tally.nativeshared.signOf

internal const val TIMER_NOTIFICATION_ID = 1
private const val CHANNEL_ID = "timer"

/**
 * The quiet line of a timer, until the card of step 18: what runs, with its time, which the system draws. The
 * name of the channel follows the language of the app.
 */
internal fun timerNotification(context: Context, timer: FollowedTimer, line: FollowedLine?): Notification {
  NotificationManagerCompat.from(context).createNotificationChannel(
    NotificationChannelCompat.Builder(CHANNEL_ID, NotificationManagerCompat.IMPORTANCE_LOW)
      .setName(timer.channelName)
      .setShowBadge(false)
      .build()
  )
  val zeroAt = line?.zeroAt
  return NotificationCompat.Builder(context, CHANNEL_ID)
    .setSmallIcon(signOf(context))
    .setContentTitle(line?.text)
    .setWhen(zeroAt ?: 0)
    .setShowWhen(zeroAt != null)
    .setUsesChronometer(zeroAt != null)
    // From its 0 on a time counts up.
    .setChronometerCountDown(zeroAt != null && zeroAt > line.from)
    .setContentIntent(openingScreen(context, timer.url))
    .setCategory(NotificationCompat.CATEGORY_WORKOUT)
    .setOngoing(true)
    .setSilent(true)
    // The system may otherwise hold the line of a service back for ten seconds.
    .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
    .build()
}
