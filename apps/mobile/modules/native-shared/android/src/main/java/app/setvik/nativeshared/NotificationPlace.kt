package app.setvik.nativeshared

import android.content.Context
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * The notifications of the app, all of them, each in its own place and channel. The number comes from the order, so no
 * two are equal; one that is added stands at the end. The settings of the phone keep a channel by its `channelId`.
 */
enum class NotificationPlace(
  private val channelId: String,
  private val importance: Int,
  private val hasBadge: Boolean
) {
  Timer("timer", NotificationManagerCompat.IMPORTANCE_LOW, hasBadge = false),
  ForgottenWorkout("forgotten-workout", NotificationManagerCompat.IMPORTANCE_DEFAULT, hasBadge = true);

  /** It may not be 0: no service can stand in front with that. */
  val id: Int = ordinal + 1

  /** A notification of this place, with the sign of the app. `channelName` follows the language of the app. */
  fun builder(context: Context, channelName: String): NotificationCompat.Builder {
    NotificationManagerCompat.from(context).createNotificationChannel(
      NotificationChannelCompat.Builder(channelId, importance)
        .setName(channelName)
        .setShowBadge(hasBadge)
        .build()
    )
    return NotificationCompat.Builder(context, channelId).setSmallIcon(signOf(context))
  }
}
