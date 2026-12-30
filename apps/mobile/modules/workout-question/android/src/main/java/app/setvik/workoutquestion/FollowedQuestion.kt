package app.setvik.workoutquestion

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.records.Required
import java.io.Serializable

// A question as JavaScript tells it: `WorkoutQuestion` in apps/mobile/src/lib/workout-question/workout-question.ts
// says what each field is. Serializable, since it is kept in a file (WorkoutQuestions.kt; the rules for that:
// KeptFile.kt).

internal class FollowedNotice : Record, Serializable {
  @Field
  @Required
  val at: Long = 0

  /** Null only in a file of a build that told no title: its `text` says it all. JavaScript always tells one. */
  @Field
  @Required
  val title: String? = null

  /** Null: there is none. It is told as null and not left out, so a name that differs is still refused. */
  @Field
  @Required
  val text: String? = null

  @Field
  @Required
  val url: String = ""

  companion object {
    private const val serialVersionUID = 1L
  }
}

internal class FollowedQuestion : Record, Serializable {
  /** In their order. */
  @Field
  @Required
  val notices: List<FollowedNotice> = emptyList()

  @Field
  @Required
  val channelName: String = ""

  @Field
  @Required
  val continueLabel: String = ""

  @Field
  @Required
  val task: String = ""

  @Field
  @Required
  val about: String = ""

  @Field
  @Required
  val endLabel: String = ""

  @Field
  @Required
  val endUrl: String = ""

  companion object {
    private const val serialVersionUID = 1L
  }
}

/** What is kept: the question, and when the notice was due that was shown of it last; 0: none was. */
internal class KeptQuestion(val question: FollowedQuestion, val shownAt: Long) : Serializable {
  fun withShown(at: Long) = KeptQuestion(question, at)

  companion object {
    private const val serialVersionUID = 1L
  }
}
