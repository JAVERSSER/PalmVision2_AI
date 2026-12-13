package com.palmvision.app.ui

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.palmvision.app.data.LineKey

// The website's brand colors (src/app/globals.css).
val Navy = Color(0xFF0E2F6B)
val Rose = Color(0xFFFF6F91)
val Ink = Color(0xFF0B1A33)

// The website's dark "night sky" scanner palette (components/palm/*.tsx).
val Night = Color(0xFF0B1530)
val NightTop = Color(0xFF16275A)
val NightBottom = Color(0xFF070E22)
val Glass = Color(0xFF0F1C3D)
val Gold = Color(0xFFE8B96A)
val GoldLight = Color(0xFFF6E7C8)
val Snow = Color(0xFFF8FAFC)
val Muted = Color.White.copy(alpha = 0.65f)
val Faint = Color.White.copy(alpha = 0.10f)
val Green = Color(0xFF34D399)
val GreenLight = Color(0xFF6EE7B7)
val Violet = Color(0xFFA78BFA)
val Amber = Color(0xFFFBBF24)
val AmberLight = Color(0xFFFDE68A)
val Red = Color(0xFFF87171)
val RedLight = Color(0xFFFECACA)

val LINE_COLORS = mapOf(
    LineKey.LIFE to Color(0xFF3DDC84),
    LineKey.HEAD to Color(0xFF5AB0FF),
    LineKey.HEART to Color(0xFFFF6F91),
    LineKey.FATE to Color(0xFFFFD166),
)

val CardShape = RoundedCornerShape(16.dp)
val ButtonShape = RoundedCornerShape(12.dp)

// Line heights leave room for Khmer, which is taller than Latin text.
private val typography = Typography(
    headlineLarge = TextStyle(fontFamily = FontFamily.Serif, fontSize = 36.sp, lineHeight = 46.sp),
    headlineMedium = TextStyle(fontFamily = FontFamily.Serif, fontSize = 29.sp, lineHeight = 40.sp),
    titleLarge = TextStyle(fontFamily = FontFamily.Serif, fontSize = 23.sp, lineHeight = 34.sp),
    titleMedium = TextStyle(fontSize = 17.sp, lineHeight = 26.sp),
    bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 26.sp),
    bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 22.sp),
    bodySmall = TextStyle(fontSize = 12.sp, lineHeight = 19.sp),
    labelSmall = TextStyle(fontSize = 11.sp, lineHeight = 16.sp),
)

@Composable
fun PalmTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Gold, onPrimary = Night,
            secondary = GoldLight, onSecondary = Night,
            background = Night, onBackground = Snow,
            surface = Glass, onSurface = Snow, onSurfaceVariant = Muted,
            surfaceContainerHigh = Color(0xFF13214A),
            outline = Faint, error = Red,
        ),
        typography = typography,
        content = content,
    )
}
