package com.palmvision.app.ui

import android.provider.Settings
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import com.palmvision.app.data.Confidence
import com.palmvision.app.data.LineKey
import com.palmvision.app.data.PalmPicture
import kotlin.math.floor
import kotlin.math.max

// Timeline (ms), as on the website.
private const val SCAN_MS = 1100
private const val DRAW_MS = 1050
private const val GAP_MS = 250

/** Where along each line its label sits (0 = start, 1 = end). */
private val LABEL_AT = mapOf(LineKey.LIFE to 1f, LineKey.HEAD to 1f, LineKey.HEART to 0.5f, LineKey.FATE to 0f)
private val BeamBlue = Color(0xFF5AB0FF)

private fun easeInOut(t: Float) = if (t < 0.5f) 2 * t * t else 1 - (-2 * t + 2) * (-2 * t + 2) / 2

/**
 * The user's own palm photo with their traced lines drawn on it by a glowing pen.
 *
 * - Default: a scan beam passes over the hand, then the lines are drawn one at a time, each with its name.
 * - [highlight]: only that line is drawn (no scan, no labels) and the other lines stay faint.
 *   Drawing starts when the picture scrolls into view.
 *
 * Estimated lines are dashed. With [animate] false (or animations off in the phone's settings)
 * the finished drawing shows at once.
 */
@Composable
fun PalmLineReveal(
    picture: PalmPicture,
    modifier: Modifier = Modifier,
    highlight: LineKey? = null,
    animate: Boolean = true,
    onDone: () -> Unit = {},
) {
    val context = LocalContext.current
    val haptics = LocalHapticFeedback.current
    val done by rememberUpdatedState(onDone)
    val image = remember(picture.bitmap) { picture.bitmap.asImageBitmap() }
    val names = mapOf(
        LineKey.LIFE to stringResource(com.palmvision.app.R.string.line_life),
        LineKey.HEAD to stringResource(com.palmvision.app.R.string.line_head),
        LineKey.HEART to stringResource(com.palmvision.app.R.string.line_heart),
        LineKey.FATE to stringResource(com.palmvision.app.R.string.line_fate),
    )
    val measurer = rememberTextMeasurer()

    // Lines the palm doesn't show (empty) are skipped, e.g. no fate line.
    val lines = picture.lines.filterValues { it.size >= 2 }
    val order = (if (highlight != null) listOf(highlight) else LineKey.entries).filter { it in lines }
    val scanMs = if (highlight != null) 0 else SCAN_MS
    val totalMs = (scanMs + order.size * (DRAW_MS + GAP_MS)).toFloat()
    val motionOff = remember { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }
    val elapsed = remember(picture, highlight) { Animatable(if (animate && !motionOff) 0f else totalMs) }
    var onScreen by remember { mutableStateOf(highlight == null) }

    LaunchedEffect(elapsed, onScreen) {
        if (!onScreen) return@LaunchedEffect
        if (elapsed.value < totalMs) elapsed.animateTo(totalMs, tween((totalMs - elapsed.value).toInt(), easing = LinearEasing))
        done()
    }
    // A light tap as each line starts, like a pen touching paper (full reveal only).
    if (highlight == null) {
        LaunchedEffect(elapsed) {
            var last = -1
            snapshotFlow { floor((elapsed.value - scanMs) / (DRAW_MS + GAP_MS)).toInt() }.collect { line ->
                if (elapsed.value < totalMs && line > last && line in order.indices) haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                last = max(last, line)
            }
        }
    }
    val finished = elapsed.value >= totalMs
    val dim by animateFloatAsState(if (highlight != null) 0.3f else if (finished) 0.12f else 0.28f, tween(700), label = "dim")

    Box(
        modifier.onGloballyPositioned {
            if (!onScreen && it.size.height > 0 && it.boundsInWindow().height >= it.size.height * 0.6f) onScreen = true
        },
    ) {
        // A mirrored photo is flipped left to right; the lines follow it and the labels stay readable.
        Image(image, contentDescription = null, Modifier.fillMaxSize().graphicsLayer { scaleX = if (picture.mirrored) -1f else 1f }, contentScale = ContentScale.Crop)
        Canvas(Modifier.fillMaxSize()) {
            // Same placement as ContentScale.Crop.
            val k = max(size.width / image.width, size.height / image.height)
            val dx = (size.width - image.width * k) / 2
            val dy = (size.height - image.height * k) / 2
            fun at(x: Float, y: Float) = Offset((if (picture.mirrored) 1 - x else x) * image.width * k + dx, y * image.height * k + dy)
            val unit = max(image.width, image.height) * k / 100 // 1% of the photo's long side
            val t = elapsed.value

            drawRect(Navy, alpha = dim)

            if (t < scanMs) {
                val y = size.height * t / scanMs
                val glow = 96.dp.toPx()
                drawRect(Brush.verticalGradient(listOf(Color.Transparent, BeamBlue.copy(alpha = 0.35f)), y - glow, y), Offset(0f, y - glow), androidx.compose.ui.geometry.Size(size.width, glow))
                drawLine(BeamBlue, Offset(0f, y), Offset(size.width, y), 12.dp.toPx(), alpha = 0.35f)
                drawLine(Color.White, Offset(0f, y), Offset(size.width, y), 3.dp.toPx())
            }

            fun pathOf(points: List<com.palmvision.app.data.Pt>) = Path().apply {
                points.forEachIndexed { n, p -> at(p.x, p.y).let { if (n == 0) moveTo(it.x, it.y) else lineTo(it.x, it.y) } }
            }

            // In highlight mode, the other lines stay faint for context.
            if (highlight != null) {
                for ((key, points) in lines) {
                    if (key != highlight) drawPath(pathOf(points), Color.White, alpha = 0.35f, style = Stroke(unit * 0.4f, cap = StrokeCap.Round))
                }
            }

            val weight = if (highlight != null) 1.4f else 1f // thicker when shown small in a card
            order.forEachIndexed { i, key ->
                val start = scanMs + i * (DRAW_MS + GAP_MS)
                val p = easeInOut(((t - start) / DRAW_MS).coerceIn(0f, 1f))
                if (p <= 0f) return@forEachIndexed
                val color = LINE_COLORS.getValue(key)
                val whole = pathOf(lines.getValue(key))
                val measure = PathMeasure().apply { setPath(whole, false) }
                val drawn = Path()
                measure.getSegment(0f, measure.length * p, drawn, true)
                val dashes = if (picture.confidence[key] == Confidence.CLEAR) null
                else PathEffect.dashPathEffect(floatArrayOf(unit * 2.4f * weight, unit * 1.9f * weight))
                fun pen(width: Float) = Stroke(width, cap = if (dashes == null) StrokeCap.Round else StrokeCap.Butt, join = StrokeJoin.Round, pathEffect = dashes)

                drawPath(drawn, Ink, alpha = 0.45f, style = pen(unit * 1.3f * weight)) // contrast on light skin
                drawPath(drawn, color, alpha = 0.35f, style = pen(unit * 2.4f * weight)) // glow
                drawPath(drawn, color, style = pen(unit * 0.6f * weight)) // ink

                if (p < 1f) {
                    val tip = measure.getPosition(measure.length * p)
                    drawCircle(color, unit * 2.2f * weight, tip, alpha = 0.45f)
                    drawCircle(Color.White, unit * 0.9f * weight, tip)
                }
                if (highlight == null && p > 0.6f) {
                    val anchor = measure.getPosition(measure.length * LABEL_AT.getValue(key))
                    val text = measurer.measure(
                        names.getValue(key),
                        TextStyle(color = Color.White, fontSize = (unit * 3.6f).toSp(), fontWeight = FontWeight.Bold, shadow = Shadow(Ink, blurRadius = unit)),
                    )
                    val w = text.size.width.toFloat()
                    val x = when {
                        anchor.x < size.width * 0.3f -> anchor.x
                        anchor.x > size.width * 0.7f -> anchor.x - w
                        else -> anchor.x - w / 2
                    }.coerceIn(0f, max(0f, size.width - w))
                    val y = (anchor.y - unit * 2 - text.size.height).coerceIn(0f, max(0f, size.height - text.size.height))
                    drawText(text, topLeft = Offset(x, y), alpha = ((p - 0.6f) / 0.4f).coerceIn(0f, 1f))
                }
            }
        }
    }
}
