package com.palmvision.app.data

import android.content.Context
import android.graphics.Bitmap
import android.util.Log
import com.palmvision.app.R
import com.palmvision.app.vision.HandDetector
import com.palmvision.app.vision.Images
import com.palmvision.app.vision.LineTracer
import com.palmvision.app.vision.PalmCrop
import com.palmvision.app.vision.Quality
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Checks a palm photo like the website: picture quality, the hand, its side, then the traced lines. Used by the palm scan and by compatibility. */
class PalmChecker(private val context: Context, private val api: PalmApi) {

    /** Scales the photo down and rates its quality. */
    suspend fun prepare(raw: Bitmap): Pair<Bitmap, Quality> = withContext(Dispatchers.Default) {
        val scaled = Images.scaleDown(raw, Images.MAX_SIDE)
        // MediaPipe reads ARGB_8888 only.
        val bitmap = if (scaled.config == Bitmap.Config.ARGB_8888) scaled else scaled.copy(Bitmap.Config.ARGB_8888, false)
        bitmap to Images.quality(bitmap)
    }

    /** A photo too poor to look for a hand in. */
    fun unusable(quality: Quality) = quality == Quality.TOO_SMALL || quality == Quality.TOO_DARK || quality == Quality.TOO_BRIGHT

    /**
     * Finds the hand, asks the server which side of it this is, and traces the lines.
     * Like the website, lines are traced only on a palm the server didn't reject.
     */
    suspend fun check(photo: Bitmap, quality: Quality): PalmPhoto = withContext(Dispatchers.Default) {
        val landmarks = try {
            HandDetector(context, live = false).use { it.detect(Images.scaleDown(photo, 640)) }
        } catch (e: RuntimeException) {
            Log.w(TAG, "Hand detection failed", e)
            null
        } ?: return@withContext PalmPhoto(photo, quality)
        // A palm that can't be cropped counts as unclear, since the server never saw it.
        val crop = PalmCrop.of(photo, landmarks) ?: return@withContext PalmPhoto(photo, quality, landmarks)
        val enhanced = crop.enhanced()
        val guides = api.lineGuides(crop, enhanced, landmarks)
        val base = PalmPhoto(photo, quality, landmarks, guides.side, offline = !guides.reachable)
        if (guides.side == Facing.BACK || guides.side == Facing.UNCLEAR) return@withContext base
        val height = LineTracer.ANALYSIS_WIDTH * crop.bitmap.height / crop.bitmap.width
        val small = Bitmap.createScaledBitmap(crop.bitmap, LineTracer.ANALYSIS_WIDTH, height, true)
        val lines = LineTracer.trace(Images.gray(small), landmarks.map(crop::toCrop), guides.lines) ?: return@withContext base
        base.copy(
            trace = PalmTrace(
                crop = crop.bitmap,
                enhanced = enhanced,
                cropLines = lines,
                photoLines = lines.mapValues { (_, points) -> points.map(crop::toPhoto) },
                // Without the server's guidance the lines are only where they usually run.
                confidence = guides.confidence ?: LineKey.entries.associateWith { Confidence.UNCERTAIN },
            ),
        )
    }

    /** Prepares and checks in one go (compatibility, where there is no step-by-step progress). */
    suspend fun load(raw: Bitmap): PalmPhoto {
        val (bitmap, quality) = prepare(raw)
        return if (unusable(quality)) PalmPhoto(bitmap, quality) else check(bitmap, quality)
    }

    private companion object {
        const val TAG = "PalmVision"
    }
}

/** Server error codes and what the app says about them. */
object ApiErrors {
    /** Errors that mean "take a new photo". */
    val PHOTO = setOf(
        "not_a_palm", "too_blurry", "too_dark", "lines_not_visible", "image_type", "image_too_large", "image_missing",
    )
    val TEXT = mapOf(
        "invalid_input" to R.string.error_invalid_input,
        "rate_limited" to R.string.error_rate_limited,
        "image_missing" to R.string.error_image_missing,
        "image_type" to R.string.error_image_type,
        "image_too_large" to R.string.error_image_too_large,
        "not_a_palm" to R.string.error_not_a_palm,
        "too_blurry" to R.string.error_too_blurry,
        "too_dark" to R.string.error_too_dark,
        "lines_not_visible" to R.string.error_lines_not_visible,
        "ai_unavailable" to R.string.error_ai_unavailable,
        "no_connection" to R.string.error_no_connection,
    )

    fun text(code: String) = TEXT[code] ?: R.string.error_generic
}
