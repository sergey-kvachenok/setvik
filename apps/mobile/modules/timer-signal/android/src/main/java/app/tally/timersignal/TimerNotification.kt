package app.tally.timersignal

import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

internal const val TIMER_NOTIFICATION_ID = 1
private const val CHANNEL_ID = "timer"

/** The sign of the approved logo in one colour: the layer of the app's own launcher icon (app.config.ts). */
private fun signOf(context: Context): Int =
  context.resources.getIdentifier("ic_launcher_monochrome", "mipmap", context.packageName)

/** A tap opens the workout in this app: "Tally" and "Tally Dev" may both be on the phone. */
private fun openingWorkout(context: Context, url: String): PendingIntent =
  PendingIntent.getActivity(
    context,
    0,
    Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(context.packageName),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
  )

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
    .setContentIntent(openingWorkout(context, timer.url))
    .setCategory(NotificationCompat.CATEGORY_WORKOUT)
    .setOngoing(true)
    .setSilent(true)
    // The system may otherwise hold the line of a service back for ten seconds.
    .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
    .build()
}
