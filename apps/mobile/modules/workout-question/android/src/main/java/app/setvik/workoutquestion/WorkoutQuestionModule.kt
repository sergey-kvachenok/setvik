package app.setvik.workoutquestion

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * What the app asks of the question: `WorkoutQuestionModule` in
 * apps/mobile/src/lib/workout-question/workout-question.ts. Both write a file, so no gesture waits for them.
 */
class WorkoutQuestionModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("WorkoutQuestion")

    AsyncFunction("follow") { question: FollowedQuestion -> WorkoutQuestions.follow(context, question) }
    AsyncFunction("stop") { WorkoutQuestions.stop(context) }
  }
}
