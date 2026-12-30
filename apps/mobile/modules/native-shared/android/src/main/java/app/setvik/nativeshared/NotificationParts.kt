package app.setvik.nativeshared

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri

/** The sign of the approved logo in one colour: the layer of the app's own launcher icon (app.config.ts). */
internal fun signOf(context: Context): Int =
  context.resources.getIdentifier("ic_launcher_monochrome", "mipmap", context.packageName)

/** A tap opens the screen at `url` in this app: "Setvik" and "Setvik Dev" may both be on the phone. */
fun openingScreen(context: Context, url: String): PendingIntent =
  PendingIntent.getActivity(
    context,
    0,
    Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(context.packageName),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
  )
