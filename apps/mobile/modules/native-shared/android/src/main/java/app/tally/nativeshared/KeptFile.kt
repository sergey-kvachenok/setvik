package app.tally.nativeshared

import android.content.Context
import android.util.AtomicFile
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.ObjectInputStream
import java.io.ObjectOutputStream
import java.io.Serializable

/**
 * One thing the native code was told, which outlives the process. It is not the user's data, and no backup has
 * it. `unreadable`: what is reported when what is there cannot be read.
 */
class KeptFile<T : Serializable>(
  context: Context,
  name: String,
  private val type: Class<T>,
  private val unreadable: String
) {
  private val file = AtomicFile(File(context.noBackupFilesDir, name))

  val isThere: Boolean get() = file.baseFile.exists()

  fun save(value: T) {
    val bytes = ByteArrayOutputStream()
    ObjectOutputStream(bytes).use { it.writeObject(value) }
    val stream = file.startWrite()
    try {
      stream.write(bytes.toByteArray())
      file.finishWrite(stream)
    } catch (error: Exception) {
      file.failWrite(stream)
      throw error
    }
  }

  /** Null: there is none, or it cannot be read, as after an update of the app that changed `type`; then it goes. */
  fun read(): T? {
    if (!isThere) return null
    return try {
      ObjectInputStream(file.openRead()).use { type.cast(it.readObject()) }
    } catch (error: Exception) {
      SignalFailures.tell(unreadable, error)
      clear()
      null
    }
  }

  fun clear() = file.delete()
}
