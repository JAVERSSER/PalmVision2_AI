package com.palmvision.app.vision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.net.Uri
import android.os.Build
import androidx.exifinterface.media.ExifInterface
import com.palmvision.app.data.Pt
import java.io.IOException
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

enum class Quality { GOOD, BLURRY, TOO_SMALL, TOO_DARK, TOO_BRIGHT }

/** A photo reduced to brightness values (0..255). */
class GrayImage(val values: FloatArray, val width: Int, val height: Int)

object Images {
    /** Long side of the photo sent to the server. */
    const val MAX_SIDE = 2048
    /** Lowered to 450 to support standard 640x480 laptop webcams. */
private const val MIN_SHORT_SIDE = 600
    private const val ANALYSIS_SIDE = 400

    // Tuned for palms: skin is smooth, so the blur check is lenient. Same values as the website.
    const val DARK_MEAN = 55f
    const val BRIGHT_MEAN = 228f
    private const val BLUR_VARIANCE = 14f
    const val LIVE_BLUR_VARIANCE = 20f

    fun scaleDown(bitmap: Bitmap, maxSide: Int): Bitmap {
        val scale = maxSide.toFloat() / max(bitmap.width, bitmap.height)
        if (scale >= 1) return bitmap
        val w = max(1, (bitmap.width * scale).roundToInt())
        val h = max(1, (bitmap.height * scale).roundToInt())
        return Bitmap.createScaledBitmap(bitmap, w, h, true)
    }

    fun rotate(bitmap: Bitmap, degrees: Int): Bitmap =
        if (degrees % 360 == 0) bitmap else transform(bitmap, Matrix().apply { postRotate(degrees.toFloat()) })

    private fun transform(bitmap: Bitmap, matrix: Matrix) =
        Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)

    /** Opens a gallery photo the right way up, scaled to [MAX_SIDE]. Null if it isn't a readable image. */
    fun load(context: Context, uri: Uri): Bitmap? = try {
        if (Build.VERSION.SDK_INT >= 28) loadModern(context, uri) else loadLegacy(context, uri)
    } catch (e: IOException) {
        null
    } catch (e: SecurityException) {
        null
    }

    @androidx.annotation.RequiresApi(28)
    private fun loadModern(context: Context, uri: Uri): Bitmap {
        val source = ImageDecoder.createSource(context.contentResolver, uri)
        return ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE // pixels must be readable
            val scale = MAX_SIDE.toFloat() / max(info.size.width, info.size.height)
            if (scale < 1) {
                decoder.setTargetSize(max(1, (info.size.width * scale).roundToInt()), max(1, (info.size.height * scale).roundToInt()))
            }
        }
    }

    /** Android 8: no ImageDecoder, so apply the photo's rotation tag by hand. */
    private fun loadLegacy(context: Context, uri: Uri): Bitmap? {
        val resolver = context.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_SIDE) sample *= 2
        val options = BitmapFactory.Options().apply { inSampleSize = sample }
        val decoded = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) } ?: return null
        val exif = resolver.openInputStream(uri)?.use { ExifInterface(it) }
        val matrix = Matrix()
        if (exif?.isFlipped == true) matrix.postScale(-1f, 1f)
        matrix.postRotate((exif?.rotationDegrees ?: 0).toFloat())
        return transform(scaleDown(decoded, MAX_SIDE), matrix)
    }

    fun gray(bitmap: Bitmap): GrayImage {
        val w = bitmap.width
        val h = bitmap.height
        val pixels = IntArray(w * h)
        bitmap.getPixels(pixels, 0, w, 0, 0, w, h)
        val values = FloatArray(pixels.size) {
            val c = pixels[it]
            0.299f * (c shr 16 and 255) + 0.587f * (c shr 8 and 255) + 0.114f * (c and 255)
        }
        return GrayImage(values, w, h)
    }

    fun brightness(image: GrayImage): Float = image.values.average().toFloat()

    /**
     * How sharp the image is (variance of the Laplacian) around the hand, or in its
     * central 80% if there is none, so a sharp background can't hide a blurry hand.
     */
    fun sharpness(image: GrayImage, hand: List<Pt>? = null): Float {
        val w = image.width
        val h = image.height
        val left = hand?.let { p -> p.minOf { it.x } - 0.03f } ?: 0.1f
        val right = hand?.let { p -> p.maxOf { it.x } + 0.03f } ?: 0.9f
        val top = hand?.let { p -> p.minOf { it.y } - 0.03f } ?: 0.1f
        val bottom = hand?.let { p -> p.maxOf { it.y } + 0.03f } ?: 0.9f
        val g = image.values
        var sum = 0.0
        var squares = 0.0
        var n = 0
        for (y in max(1, floor(h * top).toInt()) until min(h - 1, ceil(h * bottom).toInt())) {
            for (x in max(1, floor(w * left).toInt()) until min(w - 1, ceil(w * right).toInt())) {
                val i = y * w + x
                val lap = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i]
                sum += lap
                squares += lap * lap
                n++
            }
        }
        if (n == 0) return 0f
        val mean = sum / n
        return (squares / n - mean * mean).toFloat()
    }

    fun quality(bitmap: Bitmap): Quality {
        if (min(bitmap.width, bitmap.height) < MIN_SHORT_SIDE) return Quality.TOO_SMALL
        val image = gray(scaleDown(bitmap, ANALYSIS_SIDE))
        val mean = brightness(image)
        return when {
            mean < DARK_MEAN -> Quality.TOO_DARK
            mean > BRIGHT_MEAN -> Quality.TOO_BRIGHT
            sharpness(image) < BLUR_VARIANCE -> Quality.BLURRY
            else -> Quality.GOOD
        }
    }

    /** Average of the pixels within [r] of each pixel. */
    fun boxBlur(image: GrayImage, r: Int): FloatArray {
        val w = image.width
        val h = image.height
        val sat = DoubleArray((w + 1) * (h + 1))
        for (y in 0 until h) {
            var row = 0.0
            for (x in 0 until w) {
                row += image.values[y * w + x]
                sat[(y + 1) * (w + 1) + x + 1] = sat[y * (w + 1) + x + 1] + row
            }
        }
        val out = FloatArray(w * h)
        for (y in 0 until h) {
            val y0 = max(0, y - r)
            val y1 = min(h, y + r + 1)
            for (x in 0 until w) {
                val x0 = max(0, x - r)
                val x1 = min(w, x + r + 1)
                val s = sat[y1 * (w + 1) + x1] - sat[y0 * (w + 1) + x1] - sat[y1 * (w + 1) + x0] + sat[y0 * (w + 1) + x0]
                out[y * w + x] = (s / ((x1 - x0) * (y1 - y0))).toFloat()
            }
        }
        return out
    }
}
