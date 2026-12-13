package com.palmvision.app.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDefaults
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.palmvision.app.Busy
import com.palmvision.app.CompatInput
import com.palmvision.app.CompatMode
import com.palmvision.app.CompatViewModel
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import com.palmvision.app.data.ApiErrors
import com.palmvision.app.data.CompatResult
import com.palmvision.app.data.CompatSide
import com.palmvision.app.data.Content
import com.palmvision.app.data.Relation
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale

/** The website's compatibility page: who you are, how to compare, both people, then the score and full reading. */
@Composable
fun CompatScreen(vm: PalmViewModel, compat: CompatViewModel) {
    val c = content()
    // The person whose palm the camera is taking, if it is open.
    var camera by rememberSaveable { mutableStateOf<Int?>(null) }
    val result = compat.result

    if (camera != null) {
        val person = if (camera == 0) compat.a else compat.b
        PalmCamera(vm, c, { camera = null }) { bitmap, mirrored ->
            compat.usePhoto(person, vm.checker, bitmap, mirrored)
            camera = null
        }
        return
    }

    val scroll = remember(result) { androidx.compose.foundation.ScrollState(0) }
    val root = remember { LayoutHolder() }
    Column(
        Modifier.fillMaxSize().verticalScroll(scroll).onGloballyPositioned { root.coords = it }.padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        SmallButton(
            if (result != null) c.t("compat.title") else stringResource(R.string.home),
            { if (!compat.back()) vm.back() },
            icon = Icons.Back,
        )
        if (result == null) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Eyebrow(c.t("nav.compatibility"))
                Title(c.t("compat.title"), style = MaterialTheme.typography.headlineLarge)
                Text(c.t("compat.subtitle"), color = Muted)
            }
            CompatForm(vm, compat, c) { camera = it }
        } else {
            CompatResultCard(c, result)
            FullReading(result.reading, scroll, root, label = c.t("nav.compatibility"), body = null)
            PdfButton(vm, result)
            GhostButton(c.t("common.startOver"), { compat.startOver() }, Modifier.fillMaxWidth(), icon = Icons.Retake)
        }
    }
}

@Composable
private fun PdfButton(vm: PalmViewModel, result: CompatResult) {
    val saveFile = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf"), vm::savePdf)
    LaunchedEffect(vm.pdf) { if (vm.pdf != null) saveFile.launch("palmvision-compatibility.pdf") }
    vm.error?.let { Notice(stringResource(it)) }
    if (vm.pdfSaved) Notice(stringResource(R.string.pdf_saved), Tone.OK)
    GoldButton(
        stringResource(if (vm.busy == Busy.PDF) R.string.pdf_saving else R.string.pdf_save),
        { vm.makePdf(result.reading) },
        Modifier.fillMaxWidth(),
        enabled = vm.busy != Busy.PDF,
        icon = Icons.Download,
        busy = vm.busy == Busy.PDF,
    )
}

@Composable
private fun CompatForm(vm: PalmViewModel, compat: CompatViewModel, c: Content, openCamera: (Int) -> Unit) {
    val locale = currentLocale()
    val relation = compat.relation

    // Step 1: who are you two?
    StepCard(c.t("compat.stepRelation"), c.t("compat.relationQ")) {
        for (row in Relation.entries.chunked(2)) {
            // Tiles in a row share the height of the tallest.
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for (r in row) {
                    val style = RELATION_STYLE.getValue(r)
                    val on = r == relation
                    Surface(
                        selected = on,
                        onClick = { compat.pickRelation(r) },
                        modifier = Modifier.weight(1f).fillMaxHeight(),
                        shape = CardShape,
                        color = if (on) style.color.copy(alpha = 0.14f) else Color.White.copy(alpha = 0.03f),
                        contentColor = Snow,
                        border = BorderStroke(if (on) 2.dp else 1.dp, if (on) style.color else Faint),
                    ) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(style.icon, fontSize = 22.sp)
                            Text(c.t("compat.rel.${r.apiName}.label"), color = Color.White, fontWeight = FontWeight.SemiBold)
                            Text(c.t("compat.rel.${r.apiName}.hint"), color = Muted, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
                if (row.size < 2) Spacer(Modifier.weight(1f))
            }
        }
    }
    if (relation == null) return

    // Step 2: how should we compare you?
    StepCard(c.t("compat.stepMethod"), c.t("compat.methodQ")) {
        for ((mode, label, hint) in listOf(
            Triple(CompatMode.DATES, "compat.modeDates", "compat.modeDatesHint"),
            Triple(CompatMode.PALMS, "compat.modePalms", "compat.modePalmsHint"),
        )) {
            val on = compat.mode == mode
            Surface(
                selected = on,
                onClick = { compat.mode = mode },
                shape = CardShape,
                color = if (on) Gold.copy(alpha = 0.1f) else Color.White.copy(alpha = 0.03f),
                contentColor = Snow,
                border = BorderStroke(if (on) 2.dp else 1.dp, if (on) Gold else Faint),
            ) {
                Row(Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconBadge(if (mode == CompatMode.DATES) Icons.Calendar else Icons.Hand)
                    Column {
                        Text(c.t(label), color = Color.White, fontWeight = FontWeight.SemiBold)
                        Text(c.t(hint), color = Muted, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }

    // Step 3: both people.
    StepCard(c.t("compat.stepPeople"), c.t("compat.peopleQ")) {
        PersonPanel(c, compat, compat.a, c.t("compat.you"), RELATION_STYLE.getValue(relation).color, { openCamera(0) }, vm)
        Text(RELATION_STYLE.getValue(relation).join, Modifier.fillMaxWidth(), textAlign = TextAlign.Center, fontSize = 22.sp)
        PersonPanel(c, compat, compat.b, c.t("compat.rel.${relation.apiName}.other"), RELATION_STYLE.getValue(relation).color, { openCamera(1) }, vm)
    }

    compat.error?.let { code ->
        val text = c.t("errors.$code").takeIf { it != "errors.$code" } ?: stringResource(ApiErrors.text(code))
        Notice(text)
    }
    if (compat.sending) {
        KeepScreenOn()
        BusyRow(c.t("common.writing"))
    }
    GoldButton(
        if (compat.sending) c.t("common.sending") else c.t("compat.rel.${relation.apiName}.submit"),
        { compat.submit(vm.api, locale) },
        Modifier.fillMaxWidth(),
        enabled = compat.ready,
        busy = compat.sending,
    )
    if (!compat.ready && !compat.sending) Text(c.t("compat.readyHint"), Modifier.fillMaxWidth(), color = Muted, textAlign = TextAlign.Center, style = MaterialTheme.typography.bodySmall)
    if (compat.mode == CompatMode.PALMS) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Lock, null, Modifier.padding(top = 2.dp).size(16.dp), tint = Muted)
            Text(stringResource(R.string.privacy), color = Muted, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun StepCard(step: String, question: String, content: @Composable () -> Unit) {
    GlassCard {
        Eyebrow(step)
        Title(question, style = MaterialTheme.typography.titleLarge)
        content()
    }
}

/** One person: optional first name, then a birth date or a palm photo. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PersonPanel(c: Content, compat: CompatViewModel, person: CompatInput, label: String, color: Color, openCamera: () -> Unit, vm: PalmViewModel) {
    val context = LocalContext.current
    val askCamera = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted -> if (granted) openCamera() }
    val pickPhoto = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) compat.useGalleryPhoto(person, vm.checker, uri)
    }
    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = Gold, unfocusedBorderColor = Faint, focusedLabelColor = Gold, cursorColor = Gold,
        focusedTextColor = Color.White, unfocusedTextColor = Color.White,
    )

    Column(
        Modifier.fillMaxWidth().background(Night.copy(alpha = 0.6f), CardShape).border(1.dp, color.copy(alpha = 0.35f), CardShape).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(label, color = color, fontWeight = FontWeight.Bold)
        OutlinedTextField(
            person.name,
            { person.name = it.take(40) },
            Modifier.fillMaxWidth(),
            label = { Text(c.t("compat.name")) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            colors = fieldColors,
        )
        if (compat.mode == CompatMode.DATES) {
            val birth = person.birth
            BirthDateField(c.t("birth.date"), birth, c.locale, { person.birth = it }) {
                if (birth != null) {
                    val sign = com.palmvision.app.data.Sign.fromDayMonth(birth.dayOfMonth, birth.monthValue)
                    SignGlyph(sign, 18.dp)
                    Text(c.name(sign), color = Muted, style = MaterialTheme.typography.bodySmall)
                }
            }
        } else {
            PalmSlot(c, person, compat, {
                val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                if (granted) openCamera() else askCamera.launch(Manifest.permission.CAMERA)
            }) { pickPhoto.launch(IMAGE_TYPES) }
        }
    }
}

/** A person's palm photo: take or pick one, then see whether it can be used. */
@Composable
private fun PalmSlot(c: Content, person: CompatInput, compat: CompatViewModel, camera: () -> Unit, gallery: () -> Unit) {
    val photo = person.photo
    Text(c.t("compat.photo"), color = Muted, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
    when {
        person.checking -> BusyRow(stringResource(R.string.photo_tracing))
        photo != null -> {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                val picture = photo.picture
                Box(Modifier.width(96.dp).aspectRatio(3f / 4f).clip(ButtonShape).border(1.dp, Faint, ButtonShape)) {
                    if (picture != null) {
                        PalmLineReveal(picture, Modifier.fillMaxSize(), animate = false)
                    } else {
                        Image(photo.bitmap.asImageBitmap(), null, Modifier.fillMaxSize().graphicsLayer { scaleX = if (photo.mirrored) -1f else 1f }, contentScale = ContentScale.Crop)
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    val issue = photo.issue
                    when {
                        issue != null && photo.blocking -> Notice(stringResource(issueText(issue)))
                        issue != null -> Notice(stringResource(issueText(issue)), Tone.WARN)
                        else -> Notice(stringResource(R.string.photo_traced), Tone.OK)
                    }
                    SmallButton(stringResource(R.string.review_retake), { compat.clearPhoto(person) }, icon = Icons.Retake)
                }
            }
        }
        else -> {
            if (person.unreadable) Notice(stringResource(R.string.quality_unreadable))
            GoldButton(stringResource(R.string.mode_camera), camera, Modifier.fillMaxWidth(), icon = Icons.Camera)
            GhostButton(stringResource(R.string.mode_upload), gallery, Modifier.fillMaxWidth(), icon = Icons.Upload)
        }
    }
}

/** Full-screen camera for one person's palm. */
@Composable
private fun PalmCamera(vm: PalmViewModel, c: Content, close: () -> Unit, onPhoto: (android.graphics.Bitmap, Boolean) -> Unit) {
    var failed by remember { mutableStateOf(false) }
    androidx.activity.compose.BackHandler(onBack = close)
    KeepScreenOn()
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        SmallButton(stringResource(R.string.back), close, icon = Icons.Back)
        Title(c.t("compat.photo"))
        if (failed) {
            Notice(stringResource(R.string.camera_error), title = stringResource(R.string.camera_error_title))
        } else {
            CameraView(
                hand = null,
                auto = true,
                turn = vm.cameraTurn,
                front = vm.frontCamera,
                onRotate = vm::rotateCamera,
                onSwitch = vm::switchCamera,
                onFrame = {},
                onSide = {},
                onPhoto = onPhoto,
                onError = { failed = true },
            )
        }
    }
}

/** Relationship badge, the two people around the score ring, tier, summary and score breakdown. */
@Composable
private fun CompatResultCard(c: Content, result: CompatResult) {
    val relation = result.relation
    val style = RELATION_STYLE.getValue(relation)
    val tier = c.t("compat.rel.${relation.apiName}.tiers.${tierIndex(result.total)}")
    val progress = remember(result) { Animatable(0f) }
    LaunchedEffect(result) { progress.animateTo(1f, tween(1000)) }
    val ring = progress.value * result.total / 100f

    Column(
        Modifier.fillMaxWidth().clip(RoundedCard).border(1.dp, Faint, RoundedCard).background(Color(0xFF0D1838).copy(alpha = 0.8f)),
    ) {
        Column(
            Modifier.fillMaxWidth()
                .background(Brush.radialGradient(listOf(style.color.copy(alpha = 0.19f), Color.Transparent), radius = 700f))
                .padding(horizontal = 16.dp, vertical = 26.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            Text(
                "${style.icon}  ${c.t("compat.rel.${relation.apiName}.label")}",
                Modifier.background(Color.White.copy(alpha = 0.06f), CircleShape).border(1.dp, Color.White.copy(alpha = 0.15f), CircleShape).padding(horizontal = 16.dp, vertical = 6.dp),
                color = Color.White,
                fontWeight = FontWeight.SemiBold,
                style = MaterialTheme.typography.bodyMedium,
            )
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Who(c, result.a, c.t("compat.you"), style.color, Modifier.weight(1f))
                Box(Modifier.size(132.dp).semantics { contentDescription = c.t("compat.score") + " ${result.total}%" }, contentAlignment = Alignment.Center) {
                    Canvas(Modifier.fillMaxSize()) {
                        val w = 10.dp.toPx()
                        val inset = w / 2
                        val arc = Size(size.width - w, size.height - w)
                        drawArc(Color.White.copy(alpha = 0.08f), 0f, 360f, false, Offset(inset, inset), arc, style = Stroke(w))
                        drawArc(style.color.copy(alpha = 0.35f), -90f, 360f * ring, false, Offset(inset, inset), arc, style = Stroke(w * 1.8f, cap = StrokeCap.Round))
                        drawArc(style.color, -90f, 360f * ring, false, Offset(inset, inset), arc, style = Stroke(w, cap = StrokeCap.Round))
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(style.join, fontSize = 16.sp)
                        Row(verticalAlignment = Alignment.Bottom) {
                            Text("${(ring * 100).toInt()}", color = Color.White, style = MaterialTheme.typography.displaySmall)
                            Text("%", Modifier.padding(bottom = 6.dp), color = Muted, style = MaterialTheme.typography.titleMedium)
                        }
                    }
                }
                Who(c, result.b, c.t("compat.rel.${relation.apiName}.other"), style.color, Modifier.weight(1f))
            }
            Text(
                tier.uppercase(),
                Modifier.background(style.color, CircleShape).padding(horizontal = 18.dp, vertical = 6.dp),
                color = Night,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 1.sp,
                style = MaterialTheme.typography.bodyMedium,
            )
        }
        Column(
            Modifier.fillMaxWidth().background(Color(0xFF0B1430).copy(alpha = 0.7f)).padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Title(result.headline, style = MaterialTheme.typography.headlineMedium.copy(textAlign = TextAlign.Center))
                Text(result.summary, color = Color.White.copy(alpha = 0.75f), textAlign = TextAlign.Center)
            }
            Column(
                Modifier.fillMaxWidth().background(Color.White.copy(alpha = 0.04f), CardShape).border(1.dp, Faint, CardShape).padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Text("✦ ${c.t("compat.breakdown")}", color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                listOf("outlook", "emotion", "chemistry").forEachIndexed { i, part ->
                    val value = result.parts[i]
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(verticalAlignment = Alignment.Bottom) {
                            Text(c.t("compat.rel.${relation.apiName}.$part"), Modifier.weight(1f), color = Color.White.copy(alpha = 0.85f), fontWeight = FontWeight.Medium)
                            Text("$value", color = GoldLight, style = MaterialTheme.typography.titleLarge)
                        }
                        Box(Modifier.fillMaxWidth().height(10.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.08f))) {
                            Box(
                                Modifier.fillMaxHeight()
                                    .fillMaxWidth(value.coerceIn(0, 100) / 100f * progress.value)
                                    .clip(CircleShape)
                                    .background(Brush.horizontalGradient(listOf(style.color.copy(alpha = 0.6f), style.color))),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Who(c: Content, person: CompatSide, fallback: String, color: Color, modifier: Modifier) {
    val name = person.name ?: fallback
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(
            Modifier.size(64.dp).background(Night, CircleShape).border(1.dp, color.copy(alpha = 0.5f), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            val sun = person.sun
            if (sun != null) SignGlyph(sun, 34.dp) else Text(name.take(1).uppercase(), color = Gold, style = MaterialTheme.typography.headlineMedium)
        }
        Text(name, color = Color.White, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
        val sub = person.sun?.let(c::name) ?: person.handShape?.let(c::name)
        sub?.let { Text(it, color = Color.White.copy(alpha = 0.55f), style = MaterialTheme.typography.bodySmall) }
    }
}

/** The website's tierIndex: which of the four tier names a score gets. */
fun tierIndex(total: Int) = when {
    total >= 85 -> 0
    total >= 72 -> 1
    total >= 60 -> 2
    else -> 3
}

private val RoundedCard = androidx.compose.foundation.shape.RoundedCornerShape(24.dp)
