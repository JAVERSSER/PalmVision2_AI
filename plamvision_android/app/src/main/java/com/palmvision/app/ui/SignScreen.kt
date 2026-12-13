package com.palmvision.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ScrollState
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import androidx.compose.ui.res.stringResource
import com.palmvision.app.data.Content
import com.palmvision.app.data.Element
import com.palmvision.app.data.Lesson
import com.palmvision.app.data.Modality
import com.palmvision.app.data.QuizQuestion
import com.palmvision.app.data.Sign
import com.palmvision.app.data.quizQuestion
import com.palmvision.app.data.supports
import kotlinx.coroutines.launch

private val SECTIONS = listOf("overview", "strengths", "love", "work", "friends", "lesson", "tips", "myth", "matches", "quiz")

/** One sign's lesson, as the website's sign page: wheel, key facts, ten sections and a quiz. */
@Composable
fun SignScreen(vm: PalmViewModel) {
    val sign = vm.sign
    val c = content()
    val lesson = remember(c, sign) { c.lesson(sign) }
    val name = c.name(sign)
    // A new sign starts at the top.
    val scroll = remember(sign) { ScrollState(0) }
    val root = remember { LayoutHolder() }
    val anchors = remember(sign) { HashMap<String, LayoutCoordinates>() }
    val scope = rememberCoroutineScope()
    val margin = with(LocalDensity.current) { 16.dp.toPx() }
    fun jumpTo(id: String) {
        val target = anchors[id] ?: return
        val coords = root.coords ?: return
        if (!target.isAttached || !coords.isAttached) return
        val y = coords.localPositionOf(target, Offset.Zero).y - margin
        scope.launch { scroll.animateScrollTo(y.toInt().coerceAtLeast(0)) }
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(scroll).onGloballyPositioned { root.coords = it }.padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        SmallButton(c.t("lessons.allLessons"), { vm.back() }, icon = Icons.Back)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Eyebrow(c.t("lessons.lessonOf", "n" to sign.ordinal + 1))
            Title(c.t("signPage.title", "sign" to name), style = MaterialTheme.typography.headlineLarge)
            Text(lesson.summary, color = Color.White.copy(alpha = 0.8f))
        }

        SignHero(vm, c, sign, lesson)
        KeyFacts(c, sign, lesson, vm::openSign)

        // Contents.
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(c.t("lessons.contents").uppercase(), color = Color.White.copy(alpha = 0.55f), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SECTIONS.forEachIndexed { i, id ->
                    Surface(onClick = { jumpTo(id) }, shape = CircleShape, color = Color.White.copy(alpha = 0.06f), contentColor = Color.White.copy(alpha = 0.85f), border = BorderStroke(1.dp, Faint)) {
                        Text("${i + 1}. ${c.t("lessons.sections.$id")}", Modifier.padding(horizontal = 12.dp, vertical = 7.dp), fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        @Composable
        fun Part(id: String, body: @Composable () -> Unit) {
            Column(Modifier.onGloballyPositioned { anchors[id] = it }, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("%02d".format(SECTIONS.indexOf(id) + 1), color = Gold, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleMedium)
                    Text(c.t("lessons.sections.$id"), Modifier.semantics { heading() }, color = Color.White, style = MaterialTheme.typography.headlineSmall)
                }
                body()
            }
        }
        val body = Color.White.copy(alpha = 0.8f)

        Part("overview") { for (p in lesson.overview) Text(p, color = body) }
        Part("strengths") {
            ListCard(c.t("lessons.strengths"), lesson.strengths, Green, "+")
            ListCard(c.t("lessons.challenges"), lesson.challenges, Amber, "–")
        }
        Part("love") { Text(lesson.love, color = body) }
        Part("work") {
            Text(lesson.work, color = body)
            Text(c.t("lessons.careers", "sign" to name), color = Color.White, fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                for (career in lesson.careers) Tag(career, GoldLight)
            }
        }
        Part("friends") { Text(lesson.friends, color = body) }
        Part("lesson") {
            Text(c.t("lessons.lessonIntro", "sign" to name), color = Muted)
            Text(
                lesson.lesson,
                Modifier.fillMaxWidth().background(Gold.copy(alpha = 0.08f), CardShape).border(1.dp, Gold.copy(alpha = 0.3f), CardShape).padding(18.dp),
                color = GoldLight,
                style = MaterialTheme.typography.titleMedium,
            )
        }
        Part("tips") {
            Text(c.t("lessons.tipsIntro", "sign" to name), color = Muted)
            lesson.tips.forEachIndexed { i, tip ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("${i + 1}.", color = Gold, fontWeight = FontWeight.SemiBold)
                    Text(tip, color = Snow)
                }
            }
        }
        Part("myth") { Text(lesson.myth, color = body) }
        Part("matches") {
            Text(c.t("lessons.matchesIntro", "sign" to name), color = Muted)
            for (match in sign.matches) {
                Surface(onClick = { vm.openSign(match) }, shape = CardShape, color = Glass.copy(alpha = 0.8f), contentColor = Snow, border = BorderStroke(1.dp, Faint)) {
                    Row(Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        GlyphBadge(match, 44.dp)
                        Column(Modifier.weight(1f)) {
                            Text(c.name(match), color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text(matchReason(c, sign.element, match.element), color = Muted, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
            Notice(c.t("lessons.oppositeNote", "opposite" to c.name(sign.opposite), "sign" to name), Tone.WARN)
        }
        Part("quiz") {
            Text(c.t("lessons.quizIntro"), color = Muted)
            key(sign) { Quiz(c, quiz(c, sign, lesson)) }
        }

        // Previous and next lessons.
        EqualRow {
            NeighbourButton(c.t("lessons.prev"), sign.prev, c, Modifier.weight(1f)) { vm.openSign(sign.prev) }
            NeighbourButton(c.t("lessons.next"), sign.next, c, Modifier.weight(1f)) { vm.openSign(sign.next) }
        }
        Title(c.t("lessons.otherSigns"), style = MaterialTheme.typography.titleLarge)
        SignGrid(c, vm.mySign, vm::openSign, current = sign)
        GhostButton(c.t("lessons.allLessons"), { vm.back() }, Modifier.fillMaxWidth(), icon = Icons.Back)
        Text(c.t("lessons.disclaimer"), Modifier.fillMaxWidth(), color = Color.White.copy(alpha = 0.5f), textAlign = TextAlign.Center, style = MaterialTheme.typography.bodySmall)
    }
}

/** The wheel, the sign's name, dates, motto and keywords, and "set as my sign". */
@Composable
private fun SignHero(vm: PalmViewModel, c: Content, sign: Sign, lesson: Lesson) {
    val color = ELEMENT_COLORS.getValue(sign.element)
    Column(
        Modifier.fillMaxWidth()
            .background(Brush.radialGradient(listOf(color.copy(alpha = 0.18f), Glass.copy(alpha = 0.8f)), radius = 900f), CardShape)
            .border(1.dp, Faint, CardShape)
            .padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.widthIn(max = 300.dp).fillMaxWidth(), contentAlignment = Alignment.Center) {
            SignWheel(sign, vm::openSign, c.t("signPage.wheelLabel", "sign" to c.name(sign)), Modifier.fillMaxWidth())
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                SignGlyph(sign, 44.dp, GoldLight)
                Text(c.t("signPage.center").uppercase(), color = Muted, style = MaterialTheme.typography.labelSmall)
            }
        }
        Text(c.name(sign), color = Color.White, style = MaterialTheme.typography.headlineMedium)
        Text("${lesson.symbol} · ${c.dates(sign)}", color = Muted, textAlign = TextAlign.Center)
        Text("“${lesson.motto}”", color = GoldLight, style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Tag(c.name(sign.element), color)
            for (word in c.list("signPage.kw.${sign.key}")) Tag(word)
        }
        GoldButton(stringResource(R.string.horo_read), { vm.openHoroscope(sign) }, icon = Icons.Sun)
        if (vm.mySign == sign) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Check, null, Modifier.size(18.dp), tint = GreenLight)
                Text(c.t("signPage.mySign.saved"), color = GreenLight, fontWeight = FontWeight.SemiBold)
                SmallButton(c.t("signPage.mySign.remove"), { vm.saveMySign(null) })
            }
        } else {
            GhostButton(c.t("signPage.mySign.set"), { vm.saveMySign(sign) }, icon = Icons.Check)
        }
    }
}

@Composable
private fun KeyFacts(c: Content, sign: Sign, lesson: Lesson, onPick: (Sign) -> Unit) {
    val facts = listOf(
        "symbol" to lesson.symbol,
        "dates" to c.dates(sign),
        "element" to c.name(sign.element),
        "quality" to c.name(sign.modality),
        "ruler" to c.name(sign.ruler),
        "polarity" to c.name(sign.polarity),
        "opposite" to c.name(sign.opposite),
        "motto" to "“${lesson.motto}”",
        "body" to lesson.body,
        "colors" to lesson.colors,
        "stone" to lesson.stone,
        "luckyDay" to c.weekday(sign.luckyDay),
    )
    GlassCard(title = c.t("lessons.keyFacts")) {
        for (row in facts.chunked(2)) {
            EqualRow(12.dp) {
                for ((key, value) in row) {
                    val tap = if (key == "opposite") ({ onPick(sign.opposite) }) else null
                    Surface(
                        onClick = { tap?.invoke() },
                        enabled = tap != null,
                        modifier = Modifier.weight(1f),
                        shape = ButtonShape,
                        color = Color.White.copy(alpha = 0.04f),
                        contentColor = Snow,
                        border = BorderStroke(1.dp, Faint),
                    ) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(c.t("lessons.facts.$key"), color = Muted, style = MaterialTheme.typography.labelSmall)
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                if (key == "element") Box(Modifier.size(8.dp).background(ELEMENT_COLORS.getValue(sign.element), CircleShape))
                                Text(value, color = if (tap != null) GoldLight else Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
                if (row.size < 2) Spacer(Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun ListCard(title: String, items: List<String>, color: Color, mark: String) {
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

@Composable
private fun NeighbourButton(label: String, sign: Sign, c: Content, modifier: Modifier, onClick: () -> Unit) {
    Surface(onClick = onClick, modifier = modifier, shape = CardShape, color = Glass.copy(alpha = 0.8f), contentColor = Snow, border = BorderStroke(1.dp, Faint)) {
        Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
            SignGlyph(sign, 28.dp)
            Column {
                Text(label, color = Muted, style = MaterialTheme.typography.labelSmall)
                Text(c.name(sign), color = Color.White, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

private fun matchReason(c: Content, a: Element, b: Element) = when {
    a == b -> c.t("lessons.matchWhy.same")
    a.supports == b -> c.t("lessons.matchWhy.support", "a" to c.name(a), "b" to c.name(b))
    else -> c.t("lessons.matchWhy.other")
}

/** The website's five quiz questions; wrong answers come from the other signs' facts. */
private fun quiz(c: Content, sign: Sign, lesson: Lesson): List<QuizQuestion> {
    val name = c.name(sign)
    val i = sign.ordinal
    return listOf(
        quizQuestion(c.t("lessons.quiz.element", "sign" to name), c.name(sign.element), Element.entries.map(c::name), i),
        quizQuestion(c.t("lessons.quiz.ruler", "sign" to name), c.name(sign.ruler), Sign.entries.map { c.name(it.ruler) }, i + 1),
        quizQuestion(c.t("lessons.quiz.symbol", "sign" to name), lesson.symbol, Sign.entries.map { c.lesson(it).symbol }, i + 2),
        quizQuestion(c.t("lessons.quiz.quality", "sign" to name), c.name(sign.modality), Modality.entries.map(c::name), i),
        quizQuestion(c.t("lessons.quiz.opposite", "sign" to name), c.name(sign.opposite), Sign.entries.filter { it != sign }.map(c::name), i + 4),
    )
}

@Composable
private fun Quiz(c: Content, questions: List<QuizQuestion>) {
    val picked = remember { mutableStateListOf<Int?>().apply { repeat(questions.size) { add(null) } } }
    var checked by remember { mutableStateOf(false) }
    var missing by remember { mutableStateOf(false) }

    questions.forEachIndexed { q, question ->
        GlassCard {
            Text("${q + 1}. ${question.question}", color = Color.White, fontWeight = FontWeight.SemiBold)
            question.options.forEachIndexed { o, option ->
                val chosen = picked[q] == o
                val right = o == question.answer
                val (border, fill) = when {
                    checked && right -> Green to Green.copy(alpha = 0.12f)
                    checked && chosen -> Red to Red.copy(alpha = 0.12f)
                    chosen -> Gold to Gold.copy(alpha = 0.1f)
                    else -> Faint to Color.Transparent
                }
                Surface(
                    selected = chosen,
                    onClick = {
                        picked[q] = o
                        missing = false
                    },
                    enabled = !checked,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 44.dp),
                    shape = ButtonShape,
                    color = fill,
                    contentColor = Snow,
                    border = BorderStroke(1.dp, border),
                ) {
                    Text(option, Modifier.padding(horizontal = 14.dp, vertical = 11.dp))
                }
            }
            if (checked) {
                val ok = picked[q] == question.answer
                Text(
                    if (ok) c.t("lessons.quiz.correct") else "${c.t("lessons.quiz.wrong")} ${question.options[question.answer]}",
                    color = if (ok) GreenLight else RedLight,
                    fontWeight = FontWeight.SemiBold,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
        }
    }
    if (missing) Notice(c.t("lessons.quiz.pickAll"), Tone.WARN)
    if (checked) {
        val score = questions.indices.count { picked[it] == questions[it].answer }
        Text(
            c.t("lessons.quiz.score", "n" to score, "total" to questions.size),
            Modifier.fillMaxWidth(),
            color = GoldLight,
            textAlign = TextAlign.Center,
            style = MaterialTheme.typography.headlineSmall,
        )
        GhostButton(
            c.t("lessons.quiz.retry"),
            {
                for (i in picked.indices) picked[i] = null
                checked = false
            },
            Modifier.fillMaxWidth(),
            icon = Icons.Retake,
        )
    } else {
        GoldButton(
            c.t("lessons.quiz.check"),
            { if (picked.any { it == null }) missing = true else checked = true },
            Modifier.fillMaxWidth(),
        )
    }
}
