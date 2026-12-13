package com.palmvision.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** The website's night-sky page background: a soft glow at the top fading into deep navy. */
fun Modifier.nightSky() = drawBehind {
    drawRect(Night)
    drawRect(
        Brush.radialGradient(
            0f to NightTop, 0.55f to Night, 1f to NightBottom,
            center = Offset(size.width / 2, 0f),
            radius = maxOf(size.width, size.height) * 1.1f,
        ),
    )
}

/** Gold gradient button: the main action on every screen. */
@Composable
fun GoldButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null,
    busy: Boolean = false,
) {
    Surface(
        onClick = onClick,
        modifier = modifier.heightIn(min = 52.dp).alpha(if (enabled) 1f else 0.5f),
        enabled = enabled,
        shape = ButtonShape,
        color = Color.Transparent,
        contentColor = Night,
    ) {
        Row(
            Modifier.background(Brush.linearGradient(listOf(GoldLight, Gold))).padding(horizontal = 20.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (busy) Spinner(Night, 18.dp) else icon?.let { Icon(it, null, Modifier.size(18.dp)) }
            Text(text, fontWeight = FontWeight.ExtraBold, style = MaterialTheme.typography.bodyLarge)
        }
    }
}

/** Quiet outlined button on a glass background. */
@Composable
fun GhostButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null,
    color: Color = Snow,
) {
    Surface(
        onClick = onClick,
        modifier = modifier.heightIn(min = 52.dp).alpha(if (enabled) 1f else 0.5f),
        enabled = enabled,
        shape = ButtonShape,
        color = Color.White.copy(alpha = 0.03f),
        contentColor = color,
        border = BorderStroke(1.dp, Faint),
    ) {
        Row(
            Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            icon?.let { Icon(it, null, Modifier.size(18.dp)) }
            Text(text, fontWeight = FontWeight.SemiBold)
        }
    }
}

/** Small pill button, e.g. "Back" at the top of a screen. */
@Composable
fun SmallButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, color: Color = Snow) {
    Surface(
        onClick = onClick,
        modifier = modifier.heightIn(min = 44.dp),
        shape = ButtonShape,
        color = Color.White.copy(alpha = 0.03f),
        contentColor = color,
        border = BorderStroke(1.dp, Faint),
    ) {
        Row(
            Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            icon?.let { Icon(it, null, Modifier.size(16.dp)) }
            Text(text, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

/** Small gold caps above a title, like the website's "eyebrow". */
@Composable
fun Eyebrow(text: String, color: Color = Gold) {
    // Spacing out letters breaks up Khmer letter clusters, so only Latin text is tracked out.
    val khmer = text.any { it in '\u1780'..'\u17FF' }
    Text(text.uppercase(), color = color, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, letterSpacing = if (khmer) 0.sp else 2.4.sp)
}

@Composable
fun Title(text: String, modifier: Modifier = Modifier, style: androidx.compose.ui.text.TextStyle = MaterialTheme.typography.headlineMedium) {
    Text(text, modifier.semantics { heading() }, color = Color.White, style = style)
}

/** Frosted glass card. With [title], it gets the website's gold icon badge and heading. */
@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    title: String? = null,
    subtitle: String? = null,
    icon: ImageVector? = null,
    padding: Dp = 20.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    Surface(modifier.fillMaxWidth(), shape = CardShape, color = Glass.copy(alpha = 0.8f), contentColor = Snow, border = BorderStroke(1.dp, Faint)) {
        Column(Modifier.padding(padding), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            if (title != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    if (icon != null) IconBadge(icon)
                    Column {
                        Text(title, Modifier.semantics { heading() }, color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                        subtitle?.let { Text(it, color = Muted, style = MaterialTheme.typography.bodyMedium) }
                    }
                }
            }
            content()
        }
    }
}

@Composable
fun IconBadge(icon: ImageVector, size: Dp = 40.dp) {
    Box(Modifier.size(size).background(Gold.copy(alpha = 0.1f), RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
        Icon(icon, null, Modifier.size(size / 2), tint = Gold)
    }
}

enum class Tone { OK, WARN, FAIL }

/** Colored message box: amber for warnings, red for problems, green for good news. */
@Composable
fun Notice(text: String, tone: Tone = Tone.FAIL, title: String? = null) {
    val (border, fill, ink) = when (tone) {
        Tone.OK -> Triple(Green, Green, GreenLight)
        Tone.WARN -> Triple(Amber, Amber, AmberLight)
        Tone.FAIL -> Triple(Red, Red, RedLight)
    }
    Column(
        Modifier.fillMaxWidth()
            .background(fill.copy(alpha = 0.1f), ButtonShape)
            .border(1.dp, border.copy(alpha = 0.3f), ButtonShape)
            .padding(horizontal = 14.dp, vertical = 10.dp)
            .semantics { liveRegion = LiveRegionMode.Polite },
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        title?.let { Text(it, color = ink, fontWeight = FontWeight.SemiBold) }
        Text(text, color = if (title == null) ink else Muted, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
fun Spinner(color: Color = Gold, size: Dp = 26.dp) {
    CircularProgressIndicator(Modifier.size(size), color = color, strokeWidth = 2.5.dp, trackColor = Color.Transparent)
}

@Composable
fun BusyRow(text: String) {
    Row(
        Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Spinner()
        Text(text, color = Snow)
    }
}

/** Two-way segmented control (the website's "Camera | Upload photo" tabs). */
@Composable
fun <T> Segmented(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit, icons: Map<T, ImageVector> = emptyMap()) {
    Row(
        Modifier.border(1.dp, Faint, ButtonShape).padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        for ((value, label) in options) {
            val on = value == selected
            Surface(
                selected = on,
                onClick = { onSelect(value) },
                shape = RoundedCornerShape(8.dp),
                color = if (on) Gold else Color.Transparent,
                contentColor = if (on) Night else Muted,
            ) {
                Row(
                    Modifier.heightIn(min = 40.dp).padding(horizontal = 14.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    icons[value]?.let { Icon(it, null, Modifier.size(16.dp)) }
                    Text(label, fontWeight = FontWeight.Medium, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
    }
}

/** A row of equal-width items. */
@Composable
fun EqualRow(spacing: Dp = 8.dp, content: @Composable RowScope.() -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(spacing), content = content)
}

/** Line drawing of an open hand, with or without its palm lines. */
@Composable
fun PalmDrawing(
    color: Color,
    modifier: Modifier = Modifier,
    rightHand: Boolean = false,
    lines: Boolean = false,
    stroke: Float = 5f,
    highlight: com.palmvision.app.data.LineKey? = null,
    glow: Boolean = false,
) {
    val outline = remember { PathParser().parsePathString(PALM_OUTLINE).toPath() }
    val palmLines = remember { PALM_ART_LINES.map { (key, d) -> Triple(key, PathParser().parsePathString(d).toPath(), LINE_COLORS.getValue(key)) } }
    Canvas(modifier) {
        val k = minOf(size.width / PALM_ART_WIDTH, size.height / PALM_ART_HEIGHT)
        val pen = Stroke(stroke, cap = StrokeCap.Round, join = StrokeJoin.Round)
        withTransform({
            if (rightHand) scale(-1f, 1f)
            translate((size.width - PALM_ART_WIDTH * k) / 2, (size.height - PALM_ART_HEIGHT * k) / 2)
            scale(k, k, Offset.Zero)
        }) {
            if (glow) drawPath(outline, color, alpha = 0.18f, style = Stroke(stroke * 4, cap = StrokeCap.Round, join = StrokeJoin.Round))
            drawPath(outline, color, style = pen)
            if (lines || highlight != null) {
                for ((key, path, c) in palmLines) {
                    when {
                        highlight == null -> {
                            if (glow) drawPath(path, c, alpha = 0.3f, style = Stroke(stroke * 4, cap = StrokeCap.Round))
                            drawPath(path, c, style = pen)
                        }
                        key == highlight -> drawPath(path, color, style = Stroke(stroke * 2.2f, cap = StrokeCap.Round))
                        else -> drawPath(path, color, alpha = 0.3f, style = pen)
                    }
                }
            }
        }
    }
}

@Composable
fun KeepScreenOn() {
    val view = LocalView.current
    DisposableEffect(view) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }
}

/** Builds a line icon from SVG path data drawn on a 24 x 24 grid (the website's icons). */
private fun lineIcon(name: String, vararg paths: String, width: Float = 2f) = ImageVector.Builder(name, 24.dp, 24.dp, 24f, 24f).apply {
    for (d in paths) {
        addPath(
            PathParser().parsePathString(d).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = width,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        )
    }
}.build()

object Icons {
    val Camera = lineIcon("camera", "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z", "M9 13a3 3 0 1 0 6 0a3 3 0 1 0 -6 0")
    val Upload = lineIcon("upload", "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "M17 8l-5-5-5 5M12 3v12")
    val Switch = lineIcon("switch", "M3 12a9 9 0 0 1 15.5-6.2L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-15.5 6.2L3 16", "M3 21v-5h5")
    val Flip = lineIcon("flip", "M12 3v18", "M8 7 3 12l5 5V7z", "M16 7l5 5-5 5V7z")
    val Rotate = lineIcon("rotate", "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8", "M21 3v5h-5")
    val Retake = lineIcon("retake", "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5")
    val Check = lineIcon("check", "M20 6 9 17l-5-5", width = 2.5f)
    val Bulb = lineIcon("bulb", "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5", "M9 18h6M10 22h4")
    val Lock = lineIcon("lock", "M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z", "M8 11V7a4 4 0 0 1 8 0v4")
    val Alert = lineIcon("alert", "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3", "M12 9v4M12 17h.01")
    val Bolt = lineIcon("bolt", "M13 2 4 14h7l-1 8 9-12h-7l1-8z")
    val Back = lineIcon("back", "M15 5l-7 7 7 7")
    val History = lineIcon("history", "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5", "M12 7v5l4 2")
    val Settings = lineIcon(
        "settings",
        "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z",
        "M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
    )
    val Download = lineIcon("download", "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "M7 10l5 5 5-5M12 15V3")
    val Trash = lineIcon("trash", "M3 6h18", "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6", "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2")
    val Globe = lineIcon("globe", "M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", "M2 12h20", "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z")

    val Calendar = lineIcon("calendar", "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "M16 2v4M8 2v4M3 10h18")
    val Stars = lineIcon("stars", "M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6l-4.9 3.6 1.9-5.8L4 8.8h6.1z")
    val Sun = lineIcon("sun", "M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0", "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41")
    val Wheel = lineIcon("wheel", "M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", "M6 12a6 6 0 1 0 12 0a6 6 0 1 0 -12 0", "M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.9 2.9M16.2 16.2l2.9 2.9M4.9 19.1l2.9-2.9M16.2 7.8l2.9-2.9")
    val Heart = lineIcon("heart", "M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z")

    /** Outline of an open palm (the website's HandIcon). */
    val Hand = ImageVector.Builder("hand", 16.dp, 24.dp, PALM_ART_WIDTH, PALM_ART_HEIGHT).apply {
        addPath(PathParser().parsePathString(PALM_OUTLINE).toNodes(), stroke = SolidColor(Color.Black), strokeLineWidth = 16f, strokeLineJoin = StrokeJoin.Round)
    }.build()

    /** Status icons of the quality checks. */
    val Ok = lineIcon("ok", "M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", "m8 12 3 3 5-6", width = 2.2f)
    val Warn = lineIcon("warn", "M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", "M12 7v6M12 16.5h.01", width = 2.2f)
    val Fail = lineIcon("fail", "M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0", "m9 9 6 6M15 9l-6 6", width = 2.2f)
}

/** Default padding for full screens. */
val ScreenPadding = PaddingValues(horizontal = 18.dp, vertical = 16.dp)
