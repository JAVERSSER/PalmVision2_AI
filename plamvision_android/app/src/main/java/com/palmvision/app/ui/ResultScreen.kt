package com.palmvision.app.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.palmvision.app.Busy
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import com.palmvision.app.data.Confidence
import com.palmvision.app.data.LineKey
import com.palmvision.app.data.Reading
import kotlinx.coroutines.launch

private val CARD_LINES = listOf(LineKey.HEART, LineKey.HEAD, LineKey.LIFE)

/** The reading (dark scanner style): three line insights on the user's own palm, then the full reading. */
@Composable
fun ResultScreen(vm: PalmViewModel) {
    val reading = vm.reading ?: return
    val picture = vm.picture
    val scroll = rememberScrollState()
    // The scrolling content, to find where each section of the reading starts.
    val content = remember { LayoutHolder() }
    val saveFile = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf"), vm::savePdf)
    LaunchedEffect(vm.pdf) { if (vm.pdf != null) saveFile.launch("palmvision-palm.pdf") }

    Column(
        Modifier.fillMaxSize().verticalScroll(scroll).onGloballyPositioned { content.coords = it }.padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        if (vm.openedFromHistory != null) {
            SmallButton(stringResource(R.string.history_back), { vm.back() }, icon = Icons.Back)
        } else {
            SmallButton(stringResource(R.string.home), { vm.back() }, icon = Icons.Back)
        }
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Eyebrow(stringResource(R.string.result_eyebrow))
            Title(stringResource(R.string.result_title), style = MaterialTheme.typography.headlineLarge.copy(textAlign = TextAlign.Center))
        }

        for (line in CARD_LINES) {
            val insight = reading.insights[line] ?: continue
            GlassCard {
                if (picture != null && picture.lines.isNotEmpty()) {
                    // The user's own palm, with this line drawn on it as the card comes into view.
                    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                        PalmLineReveal(
                            picture,
                            Modifier.widthIn(max = 240.dp).fillMaxWidth().aspectRatio(3f / 4f).clip(ButtonShape).border(1.dp, Faint, ButtonShape),
                            highlight = line,
                        )
                    }
                } else {
                    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                        Box(Modifier.size(80.dp, 100.dp).background(Gold.copy(alpha = 0.1f), ButtonShape).padding(8.dp)) {
                            PalmDrawing(Gold, Modifier.fillMaxSize(), highlight = line, stroke = 7f)
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically) {
                    if (picture != null) Box(Modifier.size(12.dp).background(LINE_COLORS.getValue(line), CircleShape))
                    Title(stringResource(lineName(line)), style = MaterialTheme.typography.titleLarge)
                }
                when (picture?.confidence?.get(line)) {
                    Confidence.UNCERTAIN -> Text(stringResource(R.string.result_line_estimated), Modifier.fillMaxWidth(), color = Muted, textAlign = TextAlign.Center, style = MaterialTheme.typography.bodyMedium)
                    Confidence.NONE -> Text(stringResource(R.string.result_line_not_visible), Modifier.fillMaxWidth(), color = Muted, textAlign = TextAlign.Center, style = MaterialTheme.typography.bodyMedium)
                    else -> Unit
                }
                Text(insight, color = Color.White.copy(alpha = 0.8f))
            }
        }

        FullReading(reading, scroll, content)

        vm.error?.let { Notice(stringResource(it)) }
        if (vm.pdfSaved) Notice(stringResource(R.string.pdf_saved), Tone.OK)
        GoldButton(
            stringResource(if (vm.busy == Busy.PDF) R.string.pdf_saving else R.string.pdf_save),
            { vm.makePdf() },
            Modifier.fillMaxWidth(),
            enabled = vm.busy != Busy.PDF,
            icon = Icons.Download,
            busy = vm.busy == Busy.PDF,
        )
        GhostButton(stringResource(R.string.result_another), { vm.startScan() }, Modifier.fillMaxWidth(), icon = Icons.Camera)
    }
}

/** The full written reading in the website's dark style, with links to each section. Also shows the compatibility reading. */
@Composable
fun FullReading(
    reading: Reading,
    scroll: ScrollState,
    content: LayoutHolder,
    label: String = stringResource(R.string.report_label),
    body: String? = stringResource(R.string.report_body),
) {
    val scope = rememberCoroutineScope()
    val sections = remember(reading) { HashMap<Int, LayoutCoordinates>() }
    val shape = RoundedCornerShape(24.dp)
    val margin = with(LocalDensity.current) { 16.dp.toPx() }
    fun jumpTo(i: Int) {
        val target = sections[i] ?: return
        val root = content.coords ?: return
        if (!target.isAttached || !root.isAttached) return
        val y = root.localPositionOf(target, Offset.Zero).y - margin
        scope.launch { scroll.animateScrollTo(y.toInt().coerceAtLeast(0)) }
    }

    Column(
        Modifier.fillMaxWidth()
            .clip(shape)
            .border(1.dp, Faint, shape)
            .background(Color(0xFF0D1838).copy(alpha = 0.8f)),
    ) {
        Column(
            Modifier.fillMaxWidth()
                .background(Brush.radialGradient(listOf(NightTop, Night), radius = 900f))
                .padding(horizontal = 22.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Eyebrow(label)
            Title(reading.title, style = MaterialTheme.typography.headlineLarge)
            body?.let { Text(it, color = Color.White.copy(alpha = 0.8f)) }
        }
        HorizontalDivider(color = Faint)
        Column(
            Modifier.fillMaxWidth().background(Color(0xFF0B1430).copy(alpha = 0.7f)).padding(horizontal = 22.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.spacedBy(22.dp),
        ) {
            Text(reading.intro, color = Snow, style = MaterialTheme.typography.titleMedium.copy(lineHeight = MaterialTheme.typography.titleMedium.lineHeight * 1.1f))

            if (reading.highlights.isNotEmpty()) {
                Column(
                    Modifier.fillMaxWidth()
                        .clip(shape)
                        .background(Brush.linearGradient(listOf(Color(0xFF16295A), Glass)))
                        .border(1.dp, Gold.copy(alpha = 0.25f), shape)
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    SubHeading(stringResource(R.string.report_highlights))
                    for (item in reading.highlights) Bullet(item)
                }
            }

            if (reading.sections.size > 1) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(stringResource(R.string.report_contents).uppercase(), color = Color.White.copy(alpha = 0.55f), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        reading.sections.forEachIndexed { i, section ->
                            Surface(
                                onClick = { jumpTo(i) },
                                shape = CircleShape,
                                color = Color.White.copy(alpha = 0.06f),
                                contentColor = Color.White.copy(alpha = 0.85f),
                                border = BorderStroke(1.dp, Faint),
                            ) {
                                Text(section.heading, Modifier.padding(horizontal = 14.dp, vertical = 8.dp), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
            }

            reading.sections.forEachIndexed { i, section ->
                Column(
                    Modifier.onGloballyPositioned { sections[i] = it },
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    Text(section.heading, Modifier.semantics { heading() }, color = Color.White, style = MaterialTheme.typography.headlineMedium)
                    if (section.seen != null || section.meaning != null) {
                        // The evidence behind this section: the feature, then what it says.
                        Column(
                            Modifier.fillMaxWidth()
                                .background(Color.White.copy(alpha = 0.04f), CardShape)
                                .border(1.dp, Faint, CardShape)
                                .padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            section.seen?.let {
                                Column {
                                    Text(stringResource(R.string.report_seen), color = Color.White.copy(alpha = 0.55f), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                                    Text(it, color = Snow)
                                }
                            }
                            section.meaning?.let {
                                Column {
                                    Text(stringResource(R.string.report_meaning), color = Color.White.copy(alpha = 0.55f), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                                    Text(it, color = GoldLight, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                                }
                            }
                        }
                    }
                    for (paragraph in section.paragraphs) Text(paragraph, color = Color.White.copy(alpha = 0.8f))
                }
            }

            if (reading.questions.isNotEmpty()) {
                Column(
                    Modifier.fillMaxWidth().background(Color.White.copy(alpha = 0.04f), shape).border(1.dp, Faint, shape).padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    SubHeading(stringResource(R.string.report_reflect))
                    for (question in reading.questions) Bullet(question)
                }
            }
            Text(reading.closing, color = Snow, style = MaterialTheme.typography.titleMedium)
            HorizontalDivider(color = Faint)
            Text(stringResource(R.string.disclaimer), color = Muted, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
private fun SubHeading(text: String) = Text(text, Modifier.semantics { heading() }, color = Color.White, style = MaterialTheme.typography.titleLarge)

@Composable
private fun Bullet(text: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.padding(top = 10.dp).size(6.dp).background(Gold, CircleShape))
        Text(text, color = Snow)
    }
}

fun lineName(line: LineKey) = when (line) {
    LineKey.HEART -> R.string.line_heart
    LineKey.HEAD -> R.string.line_head
    LineKey.LIFE -> R.string.line_life
    LineKey.FATE -> R.string.line_fate
}

/** Holds layout coordinates without causing recomposition. */
class LayoutHolder {
    var coords: LayoutCoordinates? = null
}
