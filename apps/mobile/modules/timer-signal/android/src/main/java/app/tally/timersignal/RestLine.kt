package app.tally.timersignal

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.records.Required
import java.io.Serializable

/**
 * A rest as JavaScript tells it: `FollowedRest` in apps/mobile/src/lib/timer-signal/timer-signal.ts says what
 * each field is. Serializable, since it travels in the intent of the service, which Android sends again after
 * it killed the process.
 */
internal class RestLine : Record, Serializable {
  @Field
  @Required
  val endsAt: Long = 0

  @Field
  @Required
  val isSignalled: Boolean = false

  @Field
  @Required
  val withSound: Boolean = false

  @Field
  @Required
  val runningText: String = ""

  @Field
  @Required
  val overText: String = ""

  @Field
  @Required
  val channelName: String = ""

  @Field
  @Required
  val url: String = ""
}
