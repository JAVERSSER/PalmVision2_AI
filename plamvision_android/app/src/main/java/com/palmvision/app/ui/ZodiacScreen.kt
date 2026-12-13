package com.palmvision.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import com.palmvision.app.data.Content
import com.palmvision.app.data.Element
import com.palmvision.app.data.Modality
import com.palmvision.app.data.Planet
import com.palmvision.app.data.Sign
import org.json.JSONObject

/** The website's zodiac lessons hub: find your sign, the basics, and the 12 sign lessons. */
@Composable
fun ZodiacScreen(vm: PalmViewModel) {
    val c = content()
    val basics = c.basics

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        SmallButton(stringResource(R.string.home), { vm.back() }, icon = Icons.Back)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Eyebrow(c.t("lessons.breadcrumb"))
            Title(c.t("lessons.hubTitle"), style = MaterialTheme.typography.headlineLarge)
            Text(c.t("lessons.hubSubtitle"), color = Muted)
        }

        FindSign(vm, c)
        SignGrid(c, vm.mySign, vm::openSign)

        // The basics.
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Title(c.t("lessons.basicsTitle"))
            Text(c.t("lessons.basicsSubtitle"), color = Muted)
        }
        for (key in listOf("intro", "sunSign")) {
            val part = basics.getJSONObject(key)
            GlassCard(title = part.getString("title")) {
                for (paragraph in part.getJSONArray("body").let { a -> List(a.length()) { a.getString(it) } }) {
                    Text(paragraph, color = Color.White.copy(alpha = 0.8f))
                }
            }
        }
        GlassCard(title = c.t("lessons.elementsTitle"), subtitle = c.t("lessons.elementsIntro")) {
            for (element in Element.entries) {
                Facet(c.name(element), ELEMENT_COLORS.getValue(element), basics.text("elements", element.name)) {
                    SignChips(c, Sign.entries.filter { it.element == element }, vm::openSign)
                }
            }
        }
        GlassCard(title = c.t("lessons.modalitiesTitle"), subtitle = c.t("lessons.modalitiesIntro")) {
            for (modality in Modality.entries) {
                Facet(c.name(modality), Gold, basics.text("modalities", modality.name)) {
                    SignChips(c, Sign.entries.filter { it.modality == modality }, vm::openSign)
                }
            }
        }
        GlassCard(title = c.t("lessons.planetsTitle"), subtitle = c.t("lessons.planetsIntro")) {
            for (planet in Planet.entries) {
                val ruled = Sign.entries.filter { it.ruler == planet }
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(basics.text("planets", planet.name), color = Snow)
                    Text(c.t("lessons.rules", "signs" to ruled.joinToString(", ") { c.name(it) }), color = Gold, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }

        // The 12 lessons.
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Title(c.t("lessons.signsTitle"))
            Text(c.t("lessons.signsSubtitle"), color = Muted)
        }
        for (sign in Sign.entries) {
            Surface(
                onClick = { vm.openSign(sign) },
                shape = CardShape,
                color = Glass.copy(alpha = 0.8f),
                contentColor = Snow,
                border = BorderStroke(1.dp, Faint),
            ) {
                Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    GlyphBadge(sign, 52.dp)
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(c.t("lessons.lessonN", "n" to sign.ordinal + 1).uppercase(), color = Gold, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.labelSmall)
                        Text(c.name(sign), color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                        Text(c.lesson(sign).summary, color = Muted, style = MaterialTheme.typography.bodyMedium)
                        Text(c.t("lessons.readLesson") + " →", color = GoldLight, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
        Text(c.t("lessons.disclaimer"), color = Color.White.copy(alpha = 0.5f), textAlign = TextAlign.Center, style = MaterialTheme.typography.bodySmall, modifier = Modifier.fillMaxWidth())
    }
}

private fun JSONObject.text(group: String, key: String) = getJSONObject(group).getString(key.lowercase())

/** "Don't know your sign?": day and month in, sign out, with a note for birthdays on the edge of two signs. */
@Composable
private fun FindSign(vm: PalmViewModel, c: Content) {
    var day by rememberSaveable { mutableIntStateOf(0) }
    var month by rememberSaveable { mutableIntStateOf(0) }
    val days = if (month == 0) 31 else Sign.daysInMonth(month)
    if (day > days) day = days
    val sign = if (day > 0 && month > 0) Sign.fromDayMonth(day, month) else null
    val cusp = if (day > 0 && month > 0) Sign.cuspNeighbour(day, month) else null

    GlassCard(title = c.t("findSign.title"), subtitle = c.t("findSign.subtitle"), icon = GLYPHS.getValue(sign ?: vm.mySign ?: Sign.ARIES)) {
        EqualRow {
            Picker(c.t("findSign.day"), if (day > 0) day.toString() else "—", (1..days).map { it.toString() }, { day = it + 1 }, Modifier.weight(1f))
            Picker(c.t("findSign.month"), if (month > 0) c.month(month) else "—", (1..12).map { c.month(it) }, { month = it + 1 }, Modifier.weight(2f))
        }
        if (sign != null) {
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                GlyphBadge(sign, 56.dp)
                Column {
                    Text(c.t("findSign.result", "sign" to c.name(sign)), color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                    Text(c.dates(sign), color = Muted, style = MaterialTheme.typography.bodyMedium)
                }
            }
            cusp?.let {
                val pair = listOf(sign, it).sortedBy { s -> s.ordinal }.let { p -> if (p[0] == Sign.ARIES && p[1] == Sign.PISCES) p.reversed() else p }
                Notice(c.t("findSign.cusp", "a" to c.name(pair[0]), "b" to c.name(pair[1])), Tone.WARN)
            }
            val saved = vm.mySign == sign
            EqualRow {
                GoldButton(c.t("lessons.readLesson"), { vm.openSign(sign) }, Modifier.weight(1f))
                GhostButton(
                    c.t(if (saved) "findSign.saved" else "findSign.save"),
                    { vm.saveMySign(sign) },
                    Modifier.weight(1f),
                    enabled = !saved,
                    icon = if (saved) Icons.Check else null,
                    color = if (saved) GreenLight else Snow,
                )
            }
            Text(c.t("findSign.remember"), color = Muted, style = MaterialTheme.typography.bodySmall)
        }
    }
}

/** A labelled drop-down list. */
@Composable
fun Picker(label: String, value: String, options: List<String>, onPick: (Int) -> Unit, modifier: Modifier = Modifier) {
    var open by remember { mutableStateOf(false) }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, color = Muted, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
        Box {
            Surface(
                onClick = { open = true },
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                shape = ButtonShape,
                color = Night,
                contentColor = Color.White,
                border = BorderStroke(1.dp, if (open) Gold else Faint),
            ) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(value, Modifier.weight(1f), maxLines = 1)
                    Text("▾", color = Muted)
                }
            }
            DropdownMenu(open, { open = false }, Modifier.heightIn(max = 320.dp), containerColor = Glass) {
                options.forEachIndexed { i, option ->
                    DropdownMenuItem(
                        { Text(option, color = Snow) },
                        {
                            onPick(i)
                            open = false
                        },
                    )
                }
            }
        }
    }
}

/** The 12 signs, three to a row; the user's own sign is marked. */
@Composable
fun SignGrid(c: Content, mine: Sign?, onPick: (Sign) -> Unit, current: Sign? = null) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        for (row in Sign.entries.filter { it != current }.chunked(3)) {
            EqualRow {
                for (sign in row) {
                    Surface(
                        onClick = { onPick(sign) },
                        modifier = Modifier.weight(1f),
                        shape = CardShape,
                        color = Glass.copy(alpha = 0.8f),
                        contentColor = Snow,
                        border = BorderStroke(1.dp, if (sign == mine) Gold.copy(alpha = 0.6f) else Faint),
                    ) {
                        Column(Modifier.padding(vertical = 12.dp, horizontal = 4.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            SignGlyph(sign, 30.dp, if (sign == mine) GoldLight else Gold)
                            Text(c.name(sign), color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center)
                            Text(c.dates(sign), color = Muted, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
                        }
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

/** One element or quality: coloured name, its lesson, then its signs. */
@Composable
private fun Facet(name: String, color: Color, body: String, signs: @Composable () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(10.dp).background(color, CircleShape))
            Text(name, color = Color.White, fontWeight = FontWeight.SemiBold)
        }
        Text(body, color = Muted, style = MaterialTheme.typography.bodyMedium)
        signs()
    }
}

@Composable
fun SignChips(c: Content, signs: List<Sign>, onPick: (Sign) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        for (sign in signs) {
            Surface(onClick = { onPick(sign) }, shape = CircleShape, color = Color.White.copy(alpha = 0.06f), contentColor = Snow, border = BorderStroke(1.dp, Faint)) {
                Row(Modifier.padding(horizontal = 10.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    SignGlyph(sign, 16.dp)
                    Text(c.name(sign), style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)
                }
            }
        }
    }
}

/** A sign's glyph in a glowing round badge. */
@Composable
fun GlyphBadge(sign: Sign, size: androidx.compose.ui.unit.Dp, color: Color = ELEMENT_COLORS.getValue(sign.element)) {
    Box(
        Modifier.size(size).background(Night, CircleShape).border(1.dp, color.copy(alpha = 0.5f), CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        SignGlyph(sign, size * 0.55f, Gold)
    }
}

/** A small rounded tag. */
@Composable
fun Tag(text: String, color: Color = Snow, modifier: Modifier = Modifier) {
    Text(
        text,
        modifier.background(Color.White.copy(alpha = 0.06f), CircleShape).border(1.dp, Faint, CircleShape).padding(horizontal = 12.dp, vertical = 6.dp),
        color = color,
        fontWeight = FontWeight.Medium,
        style = MaterialTheme.typography.bodySmall,
    )
}
