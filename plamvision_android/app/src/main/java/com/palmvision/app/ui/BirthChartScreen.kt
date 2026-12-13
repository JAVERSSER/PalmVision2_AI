package com.palmvision.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.palmvision.app.AstroViewModel
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import com.palmvision.app.data.ApiErrors
import com.palmvision.app.data.BirthChart
import com.palmvision.app.data.Content
import com.palmvision.app.data.Planet
import com.palmvision.app.data.Sign
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

private val ANIMALS = listOf("rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "goat", "monkey", "rooster", "dog", "pig")
private val ANIMAL_EMOJI = listOf("🐀", "🐂", "🐅", "🐇", "🐉", "🐍", "🐎", "🐐", "🐒", "🐓", "🐕", "🐖")
/** One icon per house topic, House 1 to 12. */
private val HOUSE_ICONS = listOf("👤", "💰", "📚", "🏠", "❤️", "🩺", "🤝", "🔑", "✈️", "💼", "👥", "🔮")
/** Two-letter wheel labels, as the website's PLANET_ABBR. */
private val PLANET_ABBR = mapOf(
    Planet.SUN to "Su", Planet.MOON to "Mo", Planet.MERCURY to "Me", Planet.VENUS to "Ve", Planet.MARS to "Ma",
    Planet.JUPITER to "Ju", Planet.SATURN to "Sa", Planet.URANUS to "Ur", Planet.NEPTUNE to "Ne", Planet.PLUTO to "Pl",
)

/** The website's "Birth Chart & Khmer Zodiac" page: birth date (and optional time) in, chart and Khmer calendar out. */
@Composable
fun BirthChartScreen(vm: PalmViewModel, astro: AstroViewModel) {
    val c = content()
    val chart = astro.chart

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        SmallButton(stringResource(R.string.home), { vm.back() }, icon = Icons.Back)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Eyebrow(c.t("nav.birthChart"))
            Title(c.t("chartForm.heroTitle"), style = MaterialTheme.typography.headlineLarge)
            Text(c.t("chartForm.heroSub"), color = Muted)
        }

        GlassCard(title = "✦ " + c.t("chartForm.birthInfo")) {
            BirthDateField(c.t("birth.date"), astro.chartDate, c.locale, { astro.chartDate = it })
            TimeField(c.t("birth.time"), astro.chartTime) { astro.chartTime = it }
            Text(c.t("chartForm.timeOptional"), color = Muted, style = MaterialTheme.typography.bodySmall)
            astro.chartError?.let { code ->
                Notice(c.t("errors.$code").takeIf { it != "errors.$code" } ?: stringResource(ApiErrors.text(code)))
            }
            GoldButton(
                if (astro.chartBusy) c.t("common.loading") else c.t("chartForm.submit") + " ✦",
                { astro.makeChart(vm.api) },
                Modifier.fillMaxWidth(),
                enabled = astro.chartDate != null && !astro.chartBusy,
                busy = astro.chartBusy,
            )
            Text(c.t("chartForm.dateOnlyHint"), color = Muted, style = MaterialTheme.typography.bodySmall)
        }

        if (chart != null) {
            if (astro.chartStale) Notice(c.t("chartForm.stale"), Tone.WARN)
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                Box(
                    Modifier.widthIn(max = 340.dp).fillMaxWidth().aspectRatio(1f).background(Night, CircleShape).border(1.dp, Faint, CircleShape).padding(8.dp),
                ) {
                    ChartWheel(chart, c.t("chartForm.resultTitle"), Modifier.fillMaxSize())
                }
            }
            Title("✧ " + c.t("chartForm.yourReading"), style = MaterialTheme.typography.titleLarge)
            BigThree(c, chart)
            KhmerCalendar(c, chart)
            Houses(c, chart)
            Positions(c, chart)
        }
        Text(c.t("chartForm.disclaimer"), Modifier.fillMaxWidth(), color = Color.White.copy(alpha = 0.55f), textAlign = TextAlign.Center, style = MaterialTheme.typography.bodySmall)
        Text("${c.t("chartForm.brand")} · Khmer calendar: MomentKH (MIT)", Modifier.fillMaxWidth(), color = Color.White.copy(alpha = 0.4f), textAlign = TextAlign.Center, style = MaterialTheme.typography.labelSmall)
    }
}

/** Sun, Moon and Rising signs. */
@Composable
private fun BigThree(c: Content, chart: BirthChart) {
    val cards = listOf(
        Triple("☀️", c.t("chartForm.sunSign"), chart.sun) to c.t("chartForm.traits.${chart.sun.key}"),
        Triple("🌙", c.t("chartForm.moonSign"), chart.moon) to listOfNotNull(
            c.t("chartForm.traits.${chart.moon.key}"),
            if (chart.moonUncertain) c.t("chartForm.moonUncertain") else null,
        ).joinToString(" · "),
        Triple("↗️", c.t("chartForm.risingSign"), chart.rising) to (chart.rising?.let { c.t("chartForm.traits.${it.key}") } ?: c.t("chartForm.risingUnknown")),
    )
    for ((head, description) in cards) {
        val (icon, label, sign) = head
        GlassCard {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Text(icon, fontSize = 26.sp)
                Column(Modifier.weight(1f)) {
                    Text(label.uppercase(), color = Muted, style = MaterialTheme.typography.labelSmall)
                    Text(sign?.let(c::name) ?: "—", color = Gold, style = MaterialTheme.typography.headlineSmall)
                    Text(description, color = Muted, style = MaterialTheme.typography.bodySmall)
                }
                sign?.let { SignGlyph(it, 30.dp, Gold.copy(alpha = 0.7f)) }
            }
        }
    }
}

@Composable
private fun KhmerCalendar(c: Content, chart: BirthChart) {
    val k = chart.khmer
    GlassCard(title = "🇰🇭 " + c.t("chartForm.khmerTitle")) {
        if (k == null) {
            Text(c.t("chartForm.khmerUnavailable"), color = RedLight)
        } else {
            Text(k.lunarDate, color = Color.White, style = MaterialTheme.typography.titleMedium)
            Text(
                "${ANIMAL_EMOJI[k.animalIndex]} ${c.t("chartForm.animalYear", "animal" to c.t("chartForm.animals.${ANIMALS[k.animalIndex]}"))} · ${k.sakName} · ព.ស. ${k.beYear}",
                color = Gold,
                style = MaterialTheme.typography.titleLarge,
            )
            Text(
                "${c.t("chartForm.bornOn")}: ថ្ងៃ${k.weekdayName} · ថ្ងៃទី ${k.day}${k.moonPhaseName} ខែ${k.monthName}",
                color = Muted,
                style = MaterialTheme.typography.bodySmall,
            )
        }
        for (row in ANIMALS.indices.chunked(4)) {
            EqualRow(6.dp) {
                for (i in row) {
                    val on = k?.animalIndex == i
                    Column(
                        Modifier.weight(1f)
                            .background(if (on) Gold.copy(alpha = 0.15f) else Color.White.copy(alpha = 0.06f), ButtonShape)
                            .border(1.dp, if (on) Gold else Color.Transparent, ButtonShape)
                            .padding(vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(ANIMAL_EMOJI[i], fontSize = 19.sp)
                        Text(c.t("chartForm.animals.${ANIMALS[i]}"), color = Snow, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center, maxLines = 1)
                    }
                }
            }
        }
    }
}

@Composable
private fun Houses(c: Content, chart: BirthChart) {
    val byHouse = List(12) { h -> chart.planets.filter { chart.houseOf(it) == h + 1 } }
    GlassCard(title = c.t("chartForm.housesTitle"), subtitle = c.t(if (chart.houseCusps != null) "chartForm.housesExact" else "chartForm.housesSolar")) {
        for (row in (0 until 12).chunked(2)) {
            EqualRow(8.dp) {
                for (i in row) {
                    val sign = chart.houseSigns[i]
                    Column(
                        Modifier.weight(1f).background(Color.White.copy(alpha = 0.06f), ButtonShape).border(1.dp, Faint, ButtonShape).padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(HOUSE_ICONS[i], fontSize = 18.sp)
                            Text(c.t("chartForm.house", "n" to i + 1), color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                            SignGlyph(sign, 14.dp)
                            Text(c.name(sign), color = Gold, style = MaterialTheme.typography.bodyMedium)
                        }
                        Text(c.t("chartForm.houseTopics.h${i + 1}"), color = Muted, style = MaterialTheme.typography.bodySmall)
                        if (byHouse[i].isNotEmpty()) {
                            Text(
                                byHouse[i].joinToString(" · ") { "${PLANET_SYMBOLS.getValue(it.planet)} ${c.name(it.planet)}" },
                                color = Color.White.copy(alpha = 0.8f),
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                    }
                }
                if (row.size < 2) Spacer(Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun Positions(c: Content, chart: BirthChart) {
    GlassCard(title = c.t("chartForm.positions")) {
        chart.planets.forEachIndexed { i, p ->
            if (i > 0) HorizontalDivider(color = Faint)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(PLANET_ABBR.getValue(p.planet), Modifier.widthIn(min = 28.dp), color = Color.White.copy(alpha = 0.45f), fontWeight = FontWeight.SemiBold)
                Text(c.name(p.planet), Modifier.weight(1f), color = Color.White, fontWeight = FontWeight.SemiBold)
                Column(horizontalAlignment = Alignment.End) {
                    Text("${c.name(p.sign)} ${BirthChart.degree(p.lon)}", color = Gold)
                    Text(
                        c.t("chartForm.house", "n" to chart.houseOf(p)) + if (p.retrograde) " · ${c.t("chartForm.retro")}" else "",
                        color = Muted,
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
            }
        }
    }
}

/**
 * The website's ChartWheel: sign sectors with glyphs, house cusps (with a birth time) and planets.
 * The Ascendant sits at 9 o'clock and longitude runs anticlockwise; without one, 0° Aries is at 9 o'clock.
 */
@Composable
private fun ChartWheel(chart: BirthChart, label: String, modifier: Modifier) {
    val painters = Sign.entries.associateWith { rememberVectorPainter(GLYPHS.getValue(it)) }
    val measurer = rememberTextMeasurer()
    val labelStyle = TextStyle(color = GoldLight, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
    val ascStyle = TextStyle(color = GoldLight, fontSize = 10.sp, fontWeight = FontWeight.Bold)
    Canvas(modifier.semantics { contentDescription = label }) {
        val k = size.minDimension / 400f
        val c = Offset(size.width / 2, size.height / 2)
        val asc = chart.ascendant ?: 0f
        fun point(lon: Float, radius: Float): Offset {
            val angle = (180 - (lon - asc)) * PI / 180
            return Offset(c.x + radius * k * cos(angle).toFloat(), c.y - radius * k * sin(angle).toFloat())
        }
        val rOuter = 190f
        val rSigns = 158f
        val rInner = 128f
        val rPlanets = 104f

        drawCircle(Gold, rOuter * k, c, style = Stroke(1.5f * k))
        drawCircle(Gold.copy(alpha = 0.6f), rInner * k, c, style = Stroke(1f * k))
        drawCircle(Gold.copy(alpha = 0.35f), 40 * k, c, style = Stroke(0.8f * k))
        for (sign in Sign.entries) {
            val start = sign.ordinal * 30f
            drawLine(Gold.copy(alpha = 0.6f), point(start, rInner), point(start, rOuter), 1f * k)
            val g = point(start + 15, rSigns + 1)
            val glyph = 22 * k
            translate(g.x - glyph / 2, g.y - glyph / 2) {
                with(painters.getValue(sign)) { draw(Size(glyph, glyph), colorFilter = ColorFilter.tint(Gold)) }
            }
        }
        chart.houseCusps?.forEachIndexed { i, cusp ->
            val angle = i % 3 == 0
            drawLine(
                if (angle) GoldLight.copy(alpha = 0.9f) else Gold.copy(alpha = 0.4f),
                point(cusp, 40f),
                point(cusp, rInner),
                (if (angle) 1.6f else 0.8f) * k,
            )
        }
        // Planets close together step inward, three rings deep, so their labels don't overlap.
        val sorted = chart.planets.sortedBy { it.lon }
        var ring = 0
        sorted.forEachIndexed { i, p ->
            val tight = i > 0 && abs(p.lon - sorted[i - 1].lon) < 8
            ring = if (tight) (ring + 1) % 3 else 0
            val radius = rPlanets - ring * 22
            drawCircle(GoldLight.copy(alpha = 0.35f), 6f * k, point(p.lon, rInner - 6))
            drawCircle(GoldLight, 3.5f * k, point(p.lon, rInner - 6))
            val text = measurer.measure(PLANET_ABBR.getValue(p.planet), labelStyle)
            val at = point(p.lon, radius)
            drawText(text, topLeft = Offset(at.x - text.size.width / 2f, at.y - text.size.height / 2f))
        }
        if (chart.ascendant != null) {
            val text = measurer.measure("AC", ascStyle)
            drawText(text, topLeft = Offset(c.x - (rInner - 6) * k, c.y - 9 * k - text.size.height))
        }
    }
}
