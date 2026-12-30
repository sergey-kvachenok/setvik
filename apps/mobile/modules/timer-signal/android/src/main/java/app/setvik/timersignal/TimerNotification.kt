package app.setvik.timersignal

import android.app.Notification
import android.content.Context
import androidx.core.app.NotificationCompat
import app.setvik.nativeshared.NotificationPlace
import app.setvik.nativeshared.openingScreen

/**
 * The quiet line of a timer, until the card of step 18: what runs, with its time, which the system draws.
 */
internal fun timerNotification(context: Context, timer: FollowedTimer, line: FollowedLine?): Notification {
  val zeroAt = line?.zeroAt
  return NotificationPlace.Timer.builder(context, timer.channelName)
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
