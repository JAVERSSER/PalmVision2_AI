package com.palmvision.app.data

import android.graphics.Bitmap
import com.palmvision.app.vision.Quality
import org.json.JSONArray
import org.json.JSONObject

/** A position as a share (0..1) of an image's width and height. */
data class Pt(val x: Float, val y: Float)

enum class Hand { LEFT, RIGHT }

enum class Focus { LOVE, CAREER, MONEY, PERSONALITY, YEAR }

/** The four palm lines, in the order they are drawn. */
enum class LineKey { LIFE, HEAD, HEART, FATE }

/** CLEAR: seen on the photo. UNCERTAIN: faint or estimated. NONE: not on this palm. */
enum class Confidence { CLEAR, UNCERTAIN, NONE }

/**
 * Which side of the hand the server's AI saw. UNCLEAR also covers "no answer";
 * UNCHECKED means the server didn't check (sample mode, or the AI took too long).
 */
enum class Facing { PALM, BACK, UNCLEAR, UNCHECKED }

/** What is wrong with a photo. Only [BLURRY] still lets the user continue. */
enum class Issue { TOO_SMALL, TOO_DARK, TOO_BRIGHT, BLURRY, NO_HAND, BACK_OF_HAND, PALM_UNCLEAR }

/** The name the server uses for an enum value, e.g. "heart". */
val Enum<*>.apiName get() = name.lowercase()

/** Points per line. An empty list means the line is not visible. */
typealias PalmLines = Map<LineKey, List<Pt>>

/** An upright close-up of the palm and the lines traced on it. */
data class PalmTrace(
    val crop: Bitmap,
    val enhanced: Bitmap,
    /** Lines as positions on the crop (sent to the server). */
    val cropLines: PalmLines,
    /** The same lines as positions on the whole photo (drawn on screen). */
    val photoLines: PalmLines,
    val confidence: Map<LineKey, Confidence>,
)

/** A palm photo with the lines to draw on it: a fresh scan, or a saved reading. */
class PalmPicture(
    val bitmap: Bitmap,
    val lines: PalmLines,
    val confidence: Map<LineKey, Confidence>,
    /** Shown as a mirror image, as it was on the camera (the photo and lines themselves are not flipped). */
    val mirrored: Boolean = false,
) {
    /** Drops lines the reading says this palm doesn't show, so the drawing and the text agree. */
    fun hide(hidden: Set<LineKey>) =
        PalmPicture(bitmap, lines - hidden, confidence + hidden.associateWith { Confidence.NONE }, mirrored)
}

/**
 * A checked photo. [landmarks] are the 21 hand points (null if no hand was found);
 * [trace] is null unless the lines could be traced on a confirmed palm.
 * [offline] is set when the server couldn't be reached to check the palm side.
 */
data class PalmPhoto(
    val bitmap: Bitmap,
    val quality: Quality,
    val landmarks: List<Pt>? = null,
    val facing: Facing = Facing.UNCLEAR,
    val trace: PalmTrace? = null,
    val offline: Boolean = false,
    /** Shown as a mirror image, like the camera view it was taken from (the website's photo.mirrored). */
    val mirrored: Boolean = false,
) {
    /** The first problem, in the order the website reports them. */
    val issue: Issue? = when {
        quality == Quality.TOO_SMALL -> Issue.TOO_SMALL
        quality == Quality.TOO_DARK -> Issue.TOO_DARK
        quality == Quality.TOO_BRIGHT -> Issue.TOO_BRIGHT
        landmarks == null -> Issue.NO_HAND
        facing == Facing.BACK -> Issue.BACK_OF_HAND
        facing == Facing.UNCLEAR -> Issue.PALM_UNCLEAR
        quality == Quality.BLURRY -> Issue.BLURRY
        else -> null
    }
    val blocking get() = issue != null && issue != Issue.BLURRY
    /** Made once, so the line drawing on screen isn't restarted by every redraw. */
    val picture: PalmPicture? = trace?.let { PalmPicture(bitmap, it.photoLines, it.confidence, mirrored) }
}

data class Section(val heading: String, val seen: String?, val meaning: String?, val paragraphs: List<String>)

class Reading(
    val type: String,
    val locale: String,
    val insights: Map<LineKey, String>,
    val visible: Map<LineKey, Boolean>,
    /** The reading exactly as the server sent it; posted back to make the PDF. */
    val raw: JSONObject,
) {
    val title: String = raw.getString("title")
    val intro: String = raw.getString("intro")
    val highlights: List<String> = raw.getJSONArray("highlights").strings()
    val questions: List<String> = raw.getJSONArray("reflectionQuestions").strings()
    val closing: String = raw.getString("closing")
    val sections: List<Section> = raw.getJSONArray("sections").objects().map {
        val basis = it.optJSONObject("basis")
        Section(it.getString("heading"), basis?.getString("seen"), basis?.getString("meaning"), it.getJSONArray("paragraphs").strings())
    }
}

fun JSONArray.strings(): List<String> = List(length()) { getString(it) }

fun JSONArray.objects(): List<JSONObject> = List(length()) { getJSONObject(it) }
