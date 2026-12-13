package com.palmvision.app.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Log
import com.palmvision.app.vision.Images
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlin.math.max
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** A saved reading, as listed. The full photo is read only when the reading is opened. */
class HistoryEntry(
    val id: String,
    /** When the reading was made, in milliseconds since 1970. */
    val createdAt: Long,
    val hand: Hand?,
    val reading: Reading,
    val lines: PalmLines,
    val confidence: Map<LineKey, Confidence>,
    /** Small copy of the photo for the list, or null if it is missing. */
    val thumbnail: Bitmap?,
    /** The photo is shown as a mirror image, as it was on the camera. */
    val mirrored: Boolean = false,
)

/**
 * Palm reading history, kept only on this phone (the app's private files) like the website keeps it
 * in the browser. Every finished reading is saved while history is switched on; nothing is uploaded.
 * Each reading is two files: `<id>.json` and `<id>.jpg`. Call from a background thread.
 */
class History(context: Context) {

    private val dir = File(context.filesDir, "history")
    private val prefs = context.getSharedPreferences("settings", Context.MODE_PRIVATE)

    /** Whether finished readings are saved (on unless the user turned it off). */
    var enabled: Boolean
        get() = prefs.getBoolean(ENABLED_KEY, true)
        set(value) = prefs.edit().putBoolean(ENABLED_KEY, value).apply()

    /** All saved readings, newest first. Unreadable files are skipped. */
    fun list(): List<HistoryEntry> {
        val files = dir.listFiles { f -> f.name.endsWith(".json") } ?: return emptyList()
        return files.mapNotNull(::read).sortedByDescending { it.createdAt }
    }

    /** The full photo of a saved reading. */
    fun photo(id: String): Bitmap? = BitmapFactory.decodeFile(File(dir, "$id.jpg").path)

    /** Saves a finished reading (if history is on), keeping the newest [MAX_ENTRIES]. Returns its id, or null if not saved. */
    fun add(hand: Hand?, reading: Reading, picture: PalmPicture?): String? {
        if (!enabled) return null
        return try {
            dir.mkdirs()
            val id = UUID.randomUUID().toString()
            picture?.let { pic ->
                File(dir, "$id.jpg").outputStream().use { Images.scaleDown(pic.bitmap, PHOTO_SIDE).compress(Bitmap.CompressFormat.JPEG, 82, it) }
            }
            val json = JSONObject()
                .put("id", id)
                .put("createdAt", System.currentTimeMillis())
                .put("hand", hand?.apiName ?: JSONObject.NULL)
                .put("locale", reading.locale)
                .put("type", reading.type)
                .put("insights", JSONObject(reading.insights.mapKeys { it.key.apiName }))
                .put("visible", JSONObject(reading.visible.mapKeys { it.key.apiName }))
                .put("reading", reading.raw)
                .put("lines", linesJson(picture?.lines.orEmpty()))
                .put("confidence", JSONObject(picture?.confidence.orEmpty().entries.associate { it.key.apiName to it.value.apiName }))
                .put("mirrored", picture?.mirrored == true)
            File(dir, "$id.json").writeText(json.toString())
            list().drop(MAX_ENTRIES).forEach { delete(it.id) }
            id
        } catch (e: IOException) {
            Log.w(TAG, "Saving the reading failed", e)
            null
        }
    }

    fun delete(id: String) {
        File(dir, "$id.json").delete()
        File(dir, "$id.jpg").delete()
    }

    fun clear() {
        dir.listFiles()?.forEach { it.delete() }
    }

    private fun read(file: File): HistoryEntry? = try {
        val json = JSONObject(file.readText())
        val id = json.getString("id")
        val insights = json.getJSONObject("insights")
        val visible = json.getJSONObject("visible")
        val lines = json.optJSONObject("lines") ?: JSONObject()
        val confidence = json.optJSONObject("confidence") ?: JSONObject()
        HistoryEntry(
            id = id,
            createdAt = json.getLong("createdAt"),
            hand = Hand.entries.firstOrNull { it.apiName == json.optString("hand") },
            reading = Reading(
                type = json.getString("type"),
                locale = json.getString("locale"),
                insights = LineKey.entries.filter { insights.has(it.apiName) }.associateWith { insights.getString(it.apiName) },
                visible = LineKey.entries.associateWith { visible.optBoolean(it.apiName, true) },
                raw = json.getJSONObject("reading"),
            ),
            lines = LineKey.entries.associateWith { key ->
                lines.optJSONArray(key.apiName)?.objects()?.map { Pt(it.getDouble("x").toFloat(), it.getDouble("y").toFloat()) }.orEmpty()
            },
            confidence = LineKey.entries.associateWith { key ->
                Confidence.entries.firstOrNull { it.apiName == confidence.optString(key.apiName) } ?: Confidence.NONE
            },
            thumbnail = thumbnail(File(dir, "$id.jpg")),
            mirrored = json.optBoolean("mirrored", false),
        )
    } catch (e: JSONException) {
        Log.w(TAG, "Skipping unreadable history file ${file.name}", e)
        null
    } catch (e: IOException) {
        null
    }

    private fun thumbnail(file: File): Bitmap? {
        if (!file.exists()) return null
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.path, bounds)
        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= THUMB_SIDE) sample *= 2
        return BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample })
    }

    private fun linesJson(lines: PalmLines) = JSONObject().apply {
        for ((key, points) in lines) {
            put(key.apiName, JSONArray(points.map { JSONObject().put("x", it.x.toDouble()).put("y", it.y.toDouble()) }))
        }
    }

    private companion object {
        const val TAG = "PalmVision"
        const val ENABLED_KEY = "historyEnabled"
        const val MAX_ENTRIES = 30
        /** Long side of the stored photo: enough for the result's line drawings. */
        const val PHOTO_SIDE = 900
        const val THUMB_SIDE = 200
    }
}
