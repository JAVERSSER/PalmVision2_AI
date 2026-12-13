package com.palmvision.app.vision

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import com.palmvision.app.data.Pt
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.roundToInt

/** Geometry of an upright (fingers up) close-up of the palm, cut out of a photo. */
class PalmFrame private constructor(
    private val photoW: Float,
    private val photoH: Float,
    private val rightX: Float,
    private val rightY: Float,
    private val x0: Float,
    private val y0: Float,
    private val scale: Float,
    val width: Int,
    val height: Int,
) {
    // "Down" (middle knuckle → wrist) is "right" turned a quarter.
    private val downX get() = -rightY
    private val downY get() = rightX

    fun toCrop(p: Pt): Pt {
        val x = p.x * photoW
        val y = p.y * photoH
        return Pt((x * rightX + y * rightY - x0) * scale / width, (x * downX + y * downY - y0) * scale / height)
    }

    fun toPhoto(p: Pt): Pt {
        val u = p.x * width / scale + x0
        val v = p.y * height / scale + y0
        return Pt((u * rightX + v * downX) / photoW, (u * rightY + v * downY) / photoH)
    }

    /** Draws the photo into the crop. */
    fun matrix() = Matrix().apply {
        setValues(
            floatArrayOf(
                scale * rightX, scale * rightY, -scale * x0,
                scale * downX, scale * downY, -scale * y0,
                0f, 0f, 1f,
            ),
        )
    }

    companion object {
        /** Wrist, thumb base and knuckles: the landmarks around the palm. */
        private val PALM = listOf(0, 1, 2, 5, 9, 13, 17)
        private const val PAD = 0.3f // space around them, as a share of the palm's width
        private const val CROP_SIDE = 1024f

        /** Null if the hand is too small on the photo. */
        fun of(landmarks: List<Pt>, photoWidth: Int, photoHeight: Int): PalmFrame? {
            if (landmarks.size < 21) return null
            val w = photoWidth.toFloat()
            val h = photoHeight.toFloat()
            val px = landmarks.map { Pt(it.x * w, it.y * h) }
            val palmWidth = hypot(px[17].x - px[5].x, px[17].y - px[5].y)
            val length = hypot(px[0].x - px[9].x, px[0].y - px[9].y)
            if (palmWidth < 20 || length < 20) return null

            val downX = (px[0].x - px[9].x) / length
            val downY = (px[0].y - px[9].y) / length
            val rightX = downY
            val rightY = -downX
            val rotated = PALM.map { Pt(px[it].x * rightX + px[it].y * rightY, px[it].x * downX + px[it].y * downY) }
            val pad = palmWidth * PAD
            val x0 = rotated.minOf { it.x } - pad
            val x1 = rotated.maxOf { it.x } + pad
            val y0 = rotated.minOf { it.y } - pad
            val y1 = rotated.maxOf { it.y } + pad
            val scale = CROP_SIDE / max(x1 - x0, y1 - y0)
            return PalmFrame(w, h, rightX, rightY, x0, y0, scale, ((x1 - x0) * scale).roundToInt(), ((y1 - y0) * scale).roundToInt())
        }
    }
}

class PalmCrop(private val frame: PalmFrame, val bitmap: Bitmap) {
    fun toCrop(p: Pt) = frame.toCrop(p)
    fun toPhoto(p: Pt) = frame.toPhoto(p)

    /** Greyscale copy with uneven light removed and the creases' contrast boosted. */
    fun enhanced(): Bitmap {
        val gray = Images.gray(bitmap)
        val fine = Images.boxBlur(gray, 1)
        val coarse = Images.boxBlur(gray, (gray.width * 0.04f).roundToInt())
        val pixels = IntArray(fine.size) {
            val v = (150 + 400 * (fine[it] - coarse[it]) / (coarse[it] + 12)).roundToInt().coerceIn(0, 255)
            Color.rgb(v, v, v)
        }
        return Bitmap.createBitmap(pixels, gray.width, gray.height, Bitmap.Config.ARGB_8888)
    }

    companion object {
        fun of(photo: Bitmap, landmarks: List<Pt>): PalmCrop? {
            val frame = PalmFrame.of(landmarks, photo.width, photo.height) ?: return null
            val bitmap = Bitmap.createBitmap(frame.width, frame.height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            canvas.drawColor(Color.GRAY) // parts of the crop outside the photo
            canvas.drawBitmap(photo, frame.matrix(), Paint(Paint.FILTER_BITMAP_FLAG))
            return PalmCrop(frame, bitmap)
        }
    }
}
