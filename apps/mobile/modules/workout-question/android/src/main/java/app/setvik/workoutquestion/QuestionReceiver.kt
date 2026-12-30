package app.setvik.workoutquestion

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Wakes the question without the app: at the moment of a notice, and when the phone has lost the alarm or moved
 * its clock (AndroidManifest.xml).
 */
internal class QuestionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val isWiped = intent.action == Intent.ACTION_BOOT_COMPLETED ||
      intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
    WorkoutQuestions.goOn(context, isWiped)
  }
}
