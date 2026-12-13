package com.palmvision.app.vision

import android.content.Context
import android.graphics.Bitmap
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker
import com.palmvision.app.data.Hand
import com.palmvision.app.data.Pt
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max

/**
 * Finds the 21 hand landmarks with MediaPipe. Runs fully on the phone.
 * [live] tracks the hand from frame to frame (camera); otherwise each image is searched from scratch.
 */
class HandDetector(context: Context, private val live: Boolean) : AutoCloseable {

    private val landmarker: HandLandmarker = HandLandmarker.createFromOptions(
        context,
        HandLandmarker.HandLandmarkerOptions.builder()
            .setBaseOptions(BaseOptions.builder().setModelAssetPath("hand_landmarker.task").build())
            .setRunningMode(if (live) RunningMode.VIDEO else RunningMode.IMAGE)
            .setNumHands(1)
            .setMinHandDetectionConfidence(if (live) 0.6f else 0.5f)
            .setMinHandPresenceConfidence(if (live) 0.6f else 0.5f)
            .setMinTrackingConfidence(0.5f)
            .build(),
    )

    /** [bitmap] must be ARGB_8888. [timeMs] must increase from frame to frame when live. */
    fun detect(bitmap: Bitmap, timeMs: Long = 0): List<Pt>? {
        val image = BitmapImageBuilder(bitmap).build()
        val result = if (live) landmarker.detectForVideo(image, timeMs) else landmarker.detect(image)
        return result.landmarks().firstOrNull()?.map { Pt(it.x(), it.y()) }
    }

    override fun close() = landmarker.close()
}

/** What the live camera tells the user to do. */
enum class Hint { LOADING, NO_HAND, WHOLE_HAND, MOVE_CLOSER, OPEN_HAND, WRONG_HAND, TOO_DARK, TOO_BRIGHT, HOLD_STILL, BLURRY, READY }

object HandChecks {
    private const val EDGE_MARGIN = 0.02f // every landmark must be at least this far inside the frame
    private const val MIN_HAND_SIZE = 0.4f // the hand's larger side, as a share of the frame
    private const val FINGER_EXTENDED = 1.1f // tip must be this much farther from the wrist than the middle joint
    private val FINGERS = listOf(6 to 8, 10 to 12, 14 to 16, 18 to 20) // middle joint, tip

    private fun dist(a: Pt, b: Pt) = hypot(a.x - b.x, a.y - b.y)

    /** Average movement of the landmarks between two frames. */
    fun motion(points: List<Pt>, prev: List<Pt>?): Float =
        if (prev == null) Float.MAX_VALUE else points.indices.map { dist(points[it], prev[it]) }.average().toFloat()

    /** Results of the position checks, as listed in the "Check your image" review. */
    data class Checks(val inFrame: Boolean, val sizeOk: Boolean, val open: Boolean, val palmFacing: Boolean)

    /** Points come from an unmirrored image. With no [expected] hand, any palm passes the side check. */
    fun checks(points: List<Pt>, expected: Hand?): Checks {
        val minX = points.minOf { it.x }
        val maxX = points.maxOf { it.x }
        val minY = points.minOf { it.y }
        val maxY = points.maxOf { it.y }
        val limit = 1 - EDGE_MARGIN
        val wrist = points[0]
        return Checks(
            inFrame = minX >= EDGE_MARGIN && minY >= EDGE_MARGIN && maxX <= limit && maxY <= limit,
            sizeOk = max(maxX - minX, maxY - minY) >= MIN_HAND_SIZE,
            open = FINGERS.all { (joint, tip) -> dist(points[tip], wrist) > dist(points[joint], wrist) * FINGER_EXTENDED },
            palmFacing = expected == null || sideOf(points) == expected,
        )
    }

    /**
     * Which hand this is, assuming its palm faces the camera: the turn wrist → index → pinky is
     * clockwise on a left palm and counter-clockwise on a right palm. The back of a hand looks
     * like the other hand's palm.
     */
    fun sideOf(points: List<Pt>): Hand {
        val wrist = points[0]
        val a = points[5]
        val b = points[17]
        val cross = (a.x - wrist.x) * (b.y - wrist.y) - (a.y - wrist.y) * (b.x - wrist.x)
        return if (cross > 0) Hand.LEFT else Hand.RIGHT
    }

    /** What is wrong with the hand's position, or null if it is fine. */
    fun problem(points: List<Pt>?, expected: Hand?): Hint? {
        if (points == null) return Hint.NO_HAND
        val c = checks(points, expected)
        return when {
            !c.inFrame -> Hint.WHOLE_HAND
            !c.sizeOk -> Hint.MOVE_CLOSER
            !c.open -> Hint.OPEN_HAND
            !c.palmFacing -> Hint.WRONG_HAND
            else -> null
        }
    }

    /** How far the hand leans from upright (wrist → middle-finger knuckle), in degrees. */
    fun rotation(points: List<Pt>): Float {
        val wrist = points[0]
        val middle = points[9]
        return abs(Math.toDegrees(atan2((middle.x - wrist.x).toDouble(), (wrist.y - middle.y).toDouble())).toFloat())
    }
}
