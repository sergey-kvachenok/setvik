package app.setvik.workoutquestion

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

private const val TASK = "task"
private const val ABOUT = "about"

/** A cold start takes seconds; the service does not wait for longer than this. */
private const val TIMEOUT_MS = 60_000L

/** Runs the task of the button that needs no screen, whether the app runs or not. */
internal class AnswerService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val task = intent?.getStringExtra(TASK) ?: return null
    val answered = Arguments.createMap().apply { putString(ABOUT, intent.getStringExtra(ABOUT)) }
    return HeadlessJsTaskConfig(task, answered, TIMEOUT_MS, true)
  }

  companion object {
    fun answering(context: Context, question: FollowedQuestion): PendingIntent =
      PendingIntent.getService(
        context,
        0,
        Intent(context, AnswerService::class.java)
          .putExtra(TASK, question.task)
          .putExtra(ABOUT, question.about),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      )
  }
}
