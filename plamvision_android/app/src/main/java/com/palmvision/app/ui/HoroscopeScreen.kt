package com.palmvision.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.palmvision.app.AstroViewModel
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import com.palmvision.app.data.ApiErrors
import com.palmvision.app.data.Content
import com.palmvision.app.data.DailyHoroscope
import com.palmvision.app.data.Horoscope
import com.palmvision.app.data.MoonPhase
import com.palmvision.app.data.Sign
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/** Days either side of today the date strip offers: each new day costs the website one AI call. */
private const val DAYS_AROUND = 7

private val RATING_COLORS = listOf(Color(0xFFFF6F91), Color(0xFF4AA3FF), Color(0xFF2DD4A8), Color(0xFFF0B44C))
private val RATING_LABELS = listOf(R.string.horo_rating_love, R.string.horo_rating_career, R.string.horo_rating_health, R.string.horo_rating_money)

/** One sign's daily horoscope (as the website's earlier sign page): pick a sign and a day, read the day and its sky. */
@Composable
fun HoroscopeScreen(vm: PalmViewModel, astro: AstroViewModel) {
    val c = content()
    val sign = vm.sign
    // Null means today on the website's clock (Cambodia time).
    var date by rememberSaveable { mutableStateOf<String?>(null) }
    LaunchedEffect(sign, date, c.locale) { astro.loadHoroscope(vm.api, sign, date, c.locale) }
    val day = astro.horoscope?.takeIf { it.sign == sign && (date == null || it.date == date) }
    val language = Locale.forLanguageTag(c.locale)

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        SmallButton(stringResource(R.string.back), { vm.back() }, icon = Icons.Back)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Eyebrow(stringResource(R.string.horo_title))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                GlyphBadge(sign, 52.dp)
                Column {
                    Title(c.name(sign), style = MaterialTheme.typography.headlineLarge)
                    Text(c.dates(sign), color = Muted)
                }
            }
        }

        // The 12 signs.
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            for (s in Sign.entries) {
                val on = s == sign
                Surface(
                    selected = on,
                    onClick = { vm.selectSign(s) },
                    shape = CircleShape,
                    color = if (on) Gold else Color.White.copy(alpha = 0.06f),
                    contentColor = if (on) Night else Snow,
                    border = BorderStroke(1.dp, if (on) Gold else Faint),
                ) {
                    Row(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        SignGlyph(s, 18.dp, if (on) Night else Gold)
                        Text(c.name(s), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        DateStrip(day?.today, date ?: day?.today, language) { picked -> date = picked }

        day?.let {
            val shown = LocalDate.parse(it.date)
            val long = shown.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.FULL).withLocale(language))
            val bar = when {
                it.date == it.today -> R.string.horo_today_bar
                it.date < it.today -> R.string.horo_past_bar
                else -> R.string.horo_future_bar
            }
            Text(stringResource(bar, long), color = GoldLight, fontWeight = FontWeight.SemiBold)
        }

        astro.horoscopeError?.let { code ->
            Notice(stringResource(ApiErrors.text(code)))
            GhostButton(c.t("common.retry"), { astro.loadHoroscope(vm.api, sign, date, c.locale, force = true) }, Modifier.fillMaxWidth(), icon = Icons.Retake)
        }
        if (astro.horoscopeLoading) BusyRow(c.t("common.loading"))

        if (day != null && !astro.horoscopeLoading) {
            val h = day.horoscope
            if (h == null) Notice(c.t("horoscope.notReady"), Tone.WARN) else Reading(c, h, vm::selectSign)
            SkyCard(c, day)
        }

        GhostButton(c.t("lessons.readLesson"), { vm.openSign(sign) }, Modifier.fillMaxWidth(), icon = Icons.Stars)
        Text(c.t("lessons.disclaimer"), Modifier.fillMaxWidth(), color = Color.White.copy(alpha = 0.5f), textAlign = TextAlign.Center, style = MaterialTheme.typography.bodySmall)
    }
}

/** A week back to a week ahead, today in the middle. */
@Composable
private fun DateStrip(today: String?, selected: String?, language: Locale, onPick: (String?) -> Unit) {
    val center = today?.let(LocalDate::parse) ?: LocalDate.now()
    val scroll = rememberScrollState()
    // Start with today in view.
    LaunchedEffect(today) { scroll.scrollTo((scroll.maxValue * 0.5f).toInt()) }
    val weekday = DateTimeFormatter.ofPattern("EEE", language)
    Row(Modifier.horizontalScroll(scroll), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        for (offset in -DAYS_AROUND..DAYS_AROUND) {
            val d = center.plusDays(offset.toLong())
            val iso = d.toString()
            val on = iso == selected
            Surface(
                selected = on,
                onClick = { onPick(if (offset == 0) null else iso) },
                shape = ButtonShape,
                color = if (on) Gold.copy(alpha = 0.15f) else Color.White.copy(alpha = 0.04f),
                contentColor = Snow,
                border = BorderStroke(if (on) 2.dp else 1.dp, if (on) Gold else Faint),
            ) {
                Column(Modifier.width(56.dp).padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        if (offset == 0) stringResource(R.string.horo_today) else d.format(weekday),
                        color = if (offset == 0) Gold else Muted,
                        style = MaterialTheme.typography.labelSmall,
                        maxLines = 1,
                    )
                    Text("${d.dayOfMonth}", color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }
}

@Composable
private fun Reading(c: Content, h: Horoscope, onSign: (Sign) -> Unit) {
    GlassCard(title = c.t("horoscope.general"), icon = Icons.Stars) {
        Text(h.general, color = Color.White.copy(alpha = 0.85f))
        Tag("${c.t("horoscope.mood")}: ${h.mood}", GoldLight)
    }
    GlassCard(title = c.t("horoscope.love"), icon = Icons.Heart) { Text(h.love, color = Color.White.copy(alpha = 0.85f)) }
    GlassCard(title = c.t("horoscope.work"), icon = Icons.Bolt) { Text(h.work, color = Color.White.copy(alpha = 0.85f)) }

    GlassCard(title = stringResource(R.string.horo_ratings)) {
        h.ratings.forEachIndexed { i, value ->
            val label = stringResource(RATING_LABELS[i])
            val described = stringResource(R.string.horo_out_of, value)
            Row(
                Modifier.fillMaxWidth().semantics(mergeDescendants = true) { contentDescription = "$label: $described" },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(label, Modifier.weight(1f), color = Snow)
                Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    for (n in 1..5) Text(if (n <= value) "★" else "☆", color = if (n <= value) RATING_COLORS[i] else Color.White.copy(alpha = 0.3f), fontSize = 20.sp)
                }
            }
        }
    }

    GlassCard {
        EqualRow(12.dp) {
            LuckyFact(c.t("horoscope.lucky"), Modifier.weight(1f)) { Text("${h.luckyNumber}", color = GoldLight, style = MaterialTheme.typography.headlineMedium) }
            LuckyFact(stringResource(R.string.horo_lucky_color), Modifier.weight(1f)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(18.dp).background(Color(h.luckyHex), CircleShape).border(1.dp, Faint, CircleShape))
                    Text(h.luckyColor, color = Color.White, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        EqualRow(12.dp) {
            LuckyFact(stringResource(R.string.horo_lucky_time), Modifier.weight(1f)) { Text(h.luckyTime, color = Color.White, fontWeight = FontWeight.SemiBold) }
            LuckyFact(stringResource(R.string.horo_compatible), Modifier.weight(1f)) {
                h.compatible?.let { s ->
                    Surface(onClick = { onSign(s) }, color = Color.Transparent, contentColor = GoldLight) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            SignGlyph(s, 18.dp)
                            Text(c.name(s), fontWeight = FontWeight.SemiBold)
                        }
                    }
                } ?: Text("—", color = Muted)
            }
        }
    }

    ListBox(stringResource(R.string.horo_do), h.dos, Green, "✓")
    ListBox(stringResource(R.string.horo_avoid), h.donts, Red, "✕")
}

@Composable
private fun LuckyFact(label: String, modifier: Modifier, value: @Composable () -> Unit) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, color = Muted, style = MaterialTheme.typography.labelSmall)
        value()
    }
}

@Composable
private fun ListBox(title: String, items: List<String>, color: Color, mark: String) {
    Column(
        Modifier.fillMaxWidth().background(color.copy(alpha = 0.06f), CardShape).border(1.dp, color.copy(alpha = 0.25f), CardShape).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(title, color = color, fontWeight = FontWeight.SemiBold)
        for (item in items) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(mark, color = color, fontWeight = FontWeight.Bold)
                Text(item, color = Snow)
            }
        }
    }
}

/** "The sky today": Moon sign and phase, a sign change during the day, and retrograde planets. */
@Composable
private fun SkyCard(c: Content, day: DailyHoroscope) {
    val sky = day.sky
    GlassCard(
        title = stringResource(if (day.date == day.today) R.string.sky_today else R.string.sky_other),
        subtitle = stringResource(R.string.sky_subtitle),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            MoonDrawing(sky.elongation, Modifier.size(88.dp))
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(stringResource(R.string.sky_moon_in, c.name(sky.moonSign)), color = GoldLight, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                Text(stringResource(phaseName(sky.phase)), color = Color.White.copy(alpha = 0.8f))
                Text(stringResource(R.string.sky_lit, sky.illumination), color = Muted, style = MaterialTheme.typography.bodyMedium)
                sky.ingress?.let { (s, time) ->
                    Text(stringResource(R.string.sky_ingress, c.name(s), time), color = Color.White.copy(alpha = 0.7f), style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
        Text(stringResource(R.string.sky_retro), color = Color.White.copy(alpha = 0.8f), fontWeight = FontWeight.SemiBold)
        if (sky.retrogrades.isEmpty()) {
            Text(stringResource(R.string.sky_no_retro), color = Muted, style = MaterialTheme.typography.bodyMedium)
        } else {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                for (p in sky.retrogrades) Tag("${PLANET_SYMBOLS.getValue(p)} ${c.name(p)} ℞")
            }
        }
    }
}

private fun phaseName(phase: MoonPhase) = when (phase) {
    MoonPhase.NEW -> R.string.moon_new
    MoonPhase.WAXING_CRESCENT -> R.string.moon_waxing_crescent
    MoonPhase.FIRST_QUARTER -> R.string.moon_first_quarter
    MoonPhase.WAXING_GIBBOUS -> R.string.moon_waxing_gibbous
    MoonPhase.FULL -> R.string.moon_full
    MoonPhase.WANING_GIBBOUS -> R.string.moon_waning_gibbous
    MoonPhase.LAST_QUARTER -> R.string.moon_last_quarter
    MoonPhase.WANING_CRESCENT -> R.string.moon_waning_crescent
}

/** The Moon at a Sun–Moon angle (0 new, 180 full), lit on the right while waxing: the website's MoonPhaseIcon. */
@Composable
fun MoonDrawing(elongation: Float, modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val c = Offset(size.width / 2, size.height / 2)
        val r = size.minDimension / 2 * 40f / 48f
        drawCircle(Brush.radialGradient(listOf(GoldLight.copy(alpha = 0.25f), Color.Transparent), c, size.minDimension / 2), size.minDimension / 2, c)
        drawCircle(Color(0xFF1A2650), r, c)
        drawCircle(Color.White.copy(alpha = 0.15f), r, c, style = Stroke(1.dp.toPx()))
        val e = elongation * PI / 180
        val side = if (elongation < 180) 1f else -1f
        val lit = Path()
        for (i in 0..36) {
            val t = -PI / 2 + PI * i / 36
            val x = c.x + side * r * cos(t).toFloat()
            val y = c.y + r * sin(t).toFloat()
            if (i == 0) lit.moveTo(x, y) else lit.lineTo(x, y)
        }
        for (i in 36 downTo 0) {
            val t = -PI / 2 + PI * i / 36
            lit.lineTo(c.x + side * r * (cos(t) * cos(e)).toFloat(), c.y + r * sin(t).toFloat())
        }
        lit.close()
        drawPath(lit, GoldLight)
    }
}

/** Astronomical planet symbols, as the website's chart. */
val PLANET_SYMBOLS = mapOf(
    com.palmvision.app.data.Planet.SUN to "☉", com.palmvision.app.data.Planet.MOON to "☽",
    com.palmvision.app.data.Planet.MERCURY to "☿", com.palmvision.app.data.Planet.VENUS to "♀",
    com.palmvision.app.data.Planet.MARS to "♂", com.palmvision.app.data.Planet.JUPITER to "♃",
    com.palmvision.app.data.Planet.SATURN to "♄", com.palmvision.app.data.Planet.URANUS to "♅",
    com.palmvision.app.data.Planet.NEPTUNE to "♆", com.palmvision.app.data.Planet.PLUTO to "♇",
)
