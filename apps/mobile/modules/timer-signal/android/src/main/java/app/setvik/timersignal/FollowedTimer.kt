package app.setvik.timersignal

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.kotlin.records.Required
import java.io.Serializable

// A timer as JavaScript tells it: `FollowedTimer` in apps/mobile/src/lib/timer-signal/timer-signal.ts says what
// each field is. Serializable, since the service keeps it in a file (TimerStore.kt; the rules for
// that: KeptFile.kt).

internal class FollowedSignal : Record, Serializable {
  @Field
  @Required
  val at: Long = 0

  @Field
  @Required
  val signal: String = ""

  companion object {
    private const val serialVersionUID = 1L
  }
}

internal class FollowedLine : Record, Serializable {
  @Field
  @Required
  val from: Long = 0

  @Field
  val text: String? = null

  @Field
  val zeroAt: Long? = null

  companion object {
    private const val serialVersionUID = 1L
  }
}

internal class FollowedTimer : Record, Serializable {
  /** In their order; `TimerSignalService.follow` leaves out those that are too late. */
  @Field
  @Required
  var signals: List<FollowedSignal> = emptyList()

  @Field
  @Required
  val lines: List<FollowedLine> = emptyList()

  @Field
  @Required
  val withSound: Boolean = false

  @Field
  @Required
  val channelName: String = ""

  @Field
  @Required
  val url: String = ""

  fun lineAt(now: Long): FollowedLine? = lines.lastOrNull { it.from <= now }

  companion object {
    private const val serialVersionUID = 1L
  }
}
