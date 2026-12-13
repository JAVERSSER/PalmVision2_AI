package com.palmvision.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.palmvision.app.data.Content
import com.palmvision.app.data.Element
import com.palmvision.app.data.Relation
import com.palmvision.app.data.Sign
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

/** The website's zodiac lessons and texts in the app's language. */
@Composable
fun content(): Content {
    val context = LocalContext.current
    val locale = currentLocale()
    return remember(locale) { Content.of(context.applicationContext, locale) }
}

val ELEMENT_COLORS = mapOf(
    Element.FIRE to Color(0xFFFF7A59),
    Element.EARTH to Color(0xFF8BC34A),
    Element.AIR to Color(0xFF7CC6FF),
    Element.WATER to Color(0xFF4F8DFF),
)

/** The website's RELATION_STYLE: badge icon, the sign between the two people, and the colour. */
class RelationStyle(val icon: String, val join: String, val color: Color)

val RELATION_STYLE = mapOf(
    Relation.LOVE to RelationStyle("💞", "❤️", Color(0xFFFF6F91)),
    Relation.CRUSH to RelationStyle("💘", "✨", Color(0xFFFF7AC8)),
    Relation.FRIENDS to RelationStyle("🤝", "🤝", Color(0xFFF0B44C)),
    Relation.FAMILY to RelationStyle("🏡", "💛", Color(0xFF4FD18B)),
    Relation.WORK to RelationStyle("💼", "⚡", Color(0xFF7CC6FF)),
)

/** Hand-drawn line glyphs for the 12 signs on a 24 x 24 grid (the website's ZodiacGlyph). */
private val GLYPH_PATHS = mapOf(
    Sign.ARIES to "M12 21V10 M12 10C12 5.5 9.5 3 7 3S3 5 3 7.5 4.5 11 6.5 11 M12 10c0-4.5 2.5-7 5-7s4 2 4 4.5-1.5 3.5-3.5 3.5",
    Sign.TAURUS to "M4 3.5c1.6 3.2 4.5 5 8 5s6.4-1.8 8-5 M17 15a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
    Sign.GEMINI to "M4.5 4c4.5 1.7 10.5 1.7 15 0 M4.5 20c4.5-1.7 10.5-1.7 15 0 M9 5.2v13.6 M15 5.2v13.6",
    Sign.CANCER to "M9.5 8.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z M4.5 8.5C5 5 8.2 3.5 12 3.5s6.6 1.5 7.5 4 M14.5 15.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z M19.5 15.5c-.5 3.5-3.7 5-7.5 5s-6.6-1.5-7.5-4",
    Sign.LEO to "M10 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z M10 15c0-4-1.5-6-1.5-8a4 4 0 0 1 8 0c0 4-3.5 6.5-3.5 10.5a2.5 2.5 0 0 0 5 0",
    Sign.VIRGO to "M3 5.5c1-1 2.2-1 3 0V18 M6 8c.8-2.3 4-2.3 4 0v10 M10 8c.8-2.3 4-2.3 4 0v8.5c0 2 1 3.5 3 3.5 M14 15c1.8-3 5.5-3.2 6-1 .5 2-2.5 4.5-6 6.5",
    Sign.LIBRA to "M3 20h18 M3 16h5.5a4.5 4.5 0 1 1 7 0H21",
    Sign.SCORPIO to "M3 5.5c1-1 2.2-1 3 0V18 M6 8c.8-2.3 4-2.3 4 0v10 M10 8c.8-2.3 4-2.3 4 0v10c0 1.2.8 2 2 2h4 M18 17.5l2.5 2.5-2.5 2.5",
    Sign.SAGITTARIUS to "M4 20L20 4 M12.5 4H20v7.5 M7 11.5l5.5 5.5",
    Sign.CAPRICORN to "M3 5.5c1.6 0 3 1.6 3 4V18 M6 10c0-3 1.6-5 3.5-5S13 7 13 10v4.5c0 3 1.5 5.5 4 5.5a3 3 0 1 0 0-6c-1.8 0-3 1.2-4 3",
    Sign.AQUARIUS to "M3 10.5l3-3 3 3 3-3 3 3 3-3 3 3 M3 17.5l3-3 3 3 3-3 3 3 3-3 3 3",
    Sign.PISCES to "M5.5 3c4 4.5 4 13.5 0 18 M18.5 3c-4 4.5-4 13.5 0 18 M4 12h16",
)

val GLYPHS: Map<Sign, ImageVector> = GLYPH_PATHS.mapValues { (sign, d) ->
    ImageVector.Builder(sign.key, 24.dp, 24.dp, 24f, 24f).apply {
        addPath(
            PathParser().parsePathString(d).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 1.6f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        )
    }.build()
}

@Composable
fun SignGlyph(sign: Sign, size: Dp = 24.dp, tint: Color = Gold, modifier: Modifier = Modifier) {
    Icon(GLYPHS.getValue(sign), null, modifier.size(size), tint = tint)
}

/**
 * The zodiac wheel with [selected] lit up (the website's SignWheel). Aries starts at the left, as on a chart,
 * and the signs run anticlockwise. Tapping a sign calls [onPick].
 */
@Composable
fun SignWheel(selected: Sign, onPick: (Sign) -> Unit, label: String, modifier: Modifier = Modifier) {
    val painters = Sign.entries.associateWith { rememberVectorPainter(GLYPHS.getValue(it)) }
    Canvas(
        modifier
            .aspectRatio(1f)
            .semantics { contentDescription = label }
            .pointerInput(Unit) {
                detectTapGestures { tap ->
                    val c = Offset(size.width / 2f, size.height / 2f)
                    val r = hypot(tap.x - c.x, tap.y - c.y) / (size.width / 2f)
                    if (r < 0.45f || r > 1f) return@detectTapGestures
                    // Angle anticlockwise from the left, as the signs are laid out.
                    val a = atan2(-(tap.y - c.y), tap.x - c.x).toDouble() - PI
                    val turn = ((a / (2 * PI)) % 1 + 1) % 1
                    onPick(Sign.entries[(turn * 12).toInt() % 12])
                }
            },
    ) {
        val c = Offset(size.width / 2, size.height / 2)
        val outer = size.minDimension / 2 * 0.98f
        val inner = outer * 0.62f
        val glyphRing = (outer + inner) / 2
        val thin = Stroke(1.dp.toPx())

        drawCircle(Color.White.copy(alpha = 0.03f), outer, c)
        // The lit sector.
        // Compose measures arcs clockwise, so the anticlockwise sector is flipped.
        val start = -(210f + selected.ordinal * 30f)
        val color = ELEMENT_COLORS.getValue(selected.element)
        drawArc(
            color.copy(alpha = 0.22f), start, 30f, true,
            topLeft = Offset(c.x - outer, c.y - outer), size = Size(outer * 2, outer * 2),
        )
        drawCircle(Night, inner, c)
        drawCircle(Color.White.copy(alpha = 0.18f), outer, c, style = thin)
        drawCircle(Color.White.copy(alpha = 0.18f), inner, c, style = thin)
        drawCircle(Gold.copy(alpha = 0.35f), inner * 0.55f, c, style = thin)
        for (i in 0 until 12) {
            val angle = PI + i * PI / 6
            val dx = cos(angle).toFloat()
            val dy = -sin(angle).toFloat()
            drawLine(Color.White.copy(alpha = 0.18f), Offset(c.x + dx * inner, c.y + dy * inner), Offset(c.x + dx * outer, c.y + dy * outer), 1.dp.toPx())
        }
        val glyph = (outer - inner) * 0.5f
        for (sign in Sign.entries) {
            // Middle of the sign's sector, anticlockwise from the left.
            val angle = PI + (sign.ordinal + 0.5) * PI / 6
            val x = c.x + cos(angle).toFloat() * glyphRing
            val y = c.y - sin(angle).toFloat() * glyphRing
            val on = sign == selected
            val tint = if (on) GoldLight else Color.White.copy(alpha = 0.55f)
            translate(x - glyph / 2, y - glyph / 2) {
                with(painters.getValue(sign)) { draw(Size(glyph, glyph), colorFilter = ColorFilter.tint(tint)) }
            }
        }
        // A line from the centre to the lit sign.
        val mid = PI + (selected.ordinal + 0.5) * PI / 6
        drawLine(
            Gold.copy(alpha = 0.6f),
            Offset(c.x + cos(mid).toFloat() * inner * 0.55f, c.y - sin(mid).toFloat() * inner * 0.55f),
            Offset(c.x + cos(mid).toFloat() * inner, c.y - sin(mid).toFloat() * inner),
            1.5.dp.toPx(),
        )
    }
}
