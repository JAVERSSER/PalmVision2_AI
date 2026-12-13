package com.palmvision.app.ui

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringArrayResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.palmvision.app.Busy
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import com.palmvision.app.ScanMode
import com.palmvision.app.data.Confidence
import com.palmvision.app.data.Hand
import com.palmvision.app.data.Issue
import com.palmvision.app.data.LineKey
import com.palmvision.app.data.PalmPhoto
import com.palmvision.app.vision.HandChecks

/** The six stages of a palm scan, from "waiting for hand" to "complete" (the website's stepper). */
enum class ScanStep { WAITING, DETECTING, DETECTED, QUALITY, PROCESSING, COMPLETE }

@StringRes
fun stepName(step: ScanStep) = when (step) {
    ScanStep.WAITING -> R.string.step_waiting
    ScanStep.DETECTING -> R.string.step_detecting
    ScanStep.DETECTED -> R.string.step_detected
    ScanStep.QUALITY -> R.string.step_quality
    ScanStep.PROCESSING -> R.string.step_processing
    ScanStep.COMPLETE -> R.string.step_complete
}

private enum class CameraState { ASKING, ON, DENIED, FAILED }

/**
 * The palm scanner, on one screen like the website: live camera with auto-capture (or an upload),
 * then a review of what was measured on the photo before the scan is sent for reading.
 */
@Composable
fun ScanScreen(vm: PalmViewModel) {
    val context = LocalContext.current
    val locale = currentLocale()
    var live by remember { mutableStateOf<LiveFrame?>(null) }
    var camera by rememberSaveable { mutableStateOf(CameraState.ASKING) }

    val askCamera = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        camera = if (granted) CameraState.ON else CameraState.DENIED
    }
    val pickPhoto = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) vm.useGalleryPhoto(uri)
    }
    val openCamera = {
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        if (granted) camera = CameraState.ON else askCamera.launch(Manifest.permission.CAMERA)
    }
    val gallery = { pickPhoto.launch(IMAGE_TYPES) }

    val photo = vm.photo
    val reviewing = photo != null || (vm.busy != null && vm.busy != Busy.PDF)
    val wantCamera = vm.mode == ScanMode.CAMERA && !reviewing
    LaunchedEffect(wantCamera) {
        if (wantCamera && camera != CameraState.ON) openCamera()
        if (!wantCamera) live = null
    }
    if (vm.busy == Busy.READING || (wantCamera && camera == CameraState.ON)) KeepScreenOn()

    val step = when {
        vm.busy == Busy.CHECKING -> ScanStep.QUALITY
        vm.busy == Busy.TRACING || (vm.revealing && photo != null) -> ScanStep.PROCESSING
        photo != null && !photo.blocking -> ScanStep.COMPLETE
        else -> live?.step ?: ScanStep.WAITING
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        SmallButton(stringResource(R.string.back), { vm.back() }, icon = Icons.Back)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Eyebrow(stringResource(R.string.scan_eyebrow))
            Title(stringResource(R.string.scan_title))
            Text(stringResource(R.string.scan_body), color = Muted)
        }
        ScanStepper(step)
        // A reading the server refused because of the photo: back to the camera with the reason.
        if (photo == null && vm.busy == null) vm.error?.let { Notice(stringResource(it)) }

        if (!reviewing) {
            Segmented(
                listOf(ScanMode.CAMERA to stringResource(R.string.mode_camera), ScanMode.UPLOAD to stringResource(R.string.mode_upload)),
                vm.mode,
                { vm.mode = it },
                mapOf(ScanMode.CAMERA to Icons.Camera, ScanMode.UPLOAD to Icons.Upload),
            )
            if (vm.mode == ScanMode.CAMERA) {
                when (camera) {
                    CameraState.ON -> CameraView(
                        hand = vm.hand,
                        auto = !vm.manualHand,
                        turn = vm.cameraTurn,
                        front = vm.frontCamera,
                        onRotate = vm::rotateCamera,
                        onSwitch = vm::switchCamera,
                        onFrame = { live = it },
                        onSide = vm::handSeen,
                        onPhoto = vm::usePhoto,
                        onError = { camera = CameraState.FAILED },
                    )
                    CameraState.ASKING -> CameraPlaceholder { Spinner(size = 34.dp); Text(stringResource(R.string.camera_requesting), color = Muted) }
                    CameraState.DENIED, CameraState.FAILED -> CameraPlaceholder {
                        Icon(Icons.Alert, null, Modifier.size(40.dp), tint = Red)
                        Text(stringResource(R.string.camera_error_title), color = Color.White, fontWeight = FontWeight.SemiBold)
                        Text(
                            stringResource(if (camera == CameraState.DENIED) R.string.camera_denied else R.string.camera_error),
                            color = Muted,
                            style = MaterialTheme.typography.bodyMedium,
                        )
                        EqualRow {
                            GhostButton(stringResource(R.string.try_again), { openCamera() }, Modifier.weight(1f))
                            GoldButton(stringResource(R.string.upload_instead), { vm.mode = ScanMode.UPLOAD }, Modifier.weight(1f))
                        }
                    }
                }
            } else {
                UploadBox(gallery)
            }
        } else {
            ReviewCard(vm, locale)
        }

        HandCard(vm)
        GlassCard(title = stringResource(R.string.guide_title), icon = Icons.Bulb) {
            stringArrayResource(R.array.guide_tips).forEachIndexed { i, tip ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("${i + 1}.", color = Gold, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                    Text(tip, color = Muted, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Lock, null, Modifier.padding(top = 2.dp).size(16.dp), tint = Muted)
            Text(stringResource(R.string.privacy), color = Muted, style = MaterialTheme.typography.bodySmall)
        }
    }
}

/**
 * Photo types the "Upload photo" button accepts. It opens the system file browser (Downloads, Files, Drive,
 * Gallery), not the photo picker, which only shows the Gallery.
 */
val IMAGE_TYPES = arrayOf("image/jpeg", "image/png", "image/webp", "image/heic", "image/heif")

/** Six-stage progress of a palm scan, three to a row. */
@Composable
fun ScanStepper(current: ScanStep) {
    val label = stringResource(R.string.steps_label)
    val now = stringResource(stepName(current))
    Column(Modifier.semantics(mergeDescendants = true) { contentDescription = "$label: $now" }, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        for (row in ScanStep.entries.chunked(3)) {
            EqualRow {
                for (step in row) {
                    val done = step < current || current == ScanStep.COMPLETE
                    val active = step == current && !done
                    val (border, fill, ink) = when {
                        active -> Triple(Gold.copy(alpha = 0.6f), Gold.copy(alpha = 0.12f), Snow)
                        done -> Triple(Green.copy(alpha = 0.3f), Green.copy(alpha = 0.05f), GreenLight)
                        else -> Triple(Faint, Color.Transparent, Muted)
                    }
                    Row(
                        Modifier.weight(1f).heightIn(min = 44.dp)
                            .background(fill, ButtonShape).border(1.dp, border, ButtonShape)
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            Modifier.size(20.dp).background(if (active) Gold else if (done) Color(0xFF10B981) else Color.White.copy(alpha = 0.05f), CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            if (done) Icon(Icons.Check, null, Modifier.size(12.dp), tint = Color.White)
                            else Text("${step.ordinal + 1}", color = if (active) Night else Muted, fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                        }
                        Text(stringResource(stepName(step)), color = ink, fontSize = 11.sp, lineHeight = 14.sp, fontWeight = FontWeight.Medium)
                    }
                }
            }
        }
    }
}

@Composable
private fun CameraPlaceholder(content: @Composable () -> Unit) {
    Box(
        Modifier.fillMaxWidth().aspectRatio(3f / 4f).clip(CardShape).background(Night.copy(alpha = 0.9f)).border(1.dp, Faint, CardShape).padding(24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) { content() }
    }
}

/** Big dashed tile that opens the photo picker. */
@Composable
private fun UploadBox(onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth().aspectRatio(4f / 3f).drawBehind {
            val stroke = 2.dp.toPx()
            drawRoundRect(
                Faint,
                cornerRadius = CornerRadius(16.dp.toPx()),
                style = Stroke(stroke, pathEffect = PathEffect.dashPathEffect(floatArrayOf(stroke * 4, stroke * 3))),
            )
        },
        shape = CardShape,
        color = Color.Transparent,
    ) {
        Column(Modifier.padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically)) {
            IconBadge(Icons.Upload, 64.dp)
            Text(stringResource(R.string.upload_title), color = Color.White, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyLarge)
            Text(stringResource(R.string.upload_hint), color = Muted, style = MaterialTheme.typography.bodyMedium)
            Text(
                "JPG · PNG · WEBP",
                Modifier.border(1.dp, Faint, CircleShape).padding(horizontal = 10.dp, vertical = 4.dp),
                color = Muted,
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}

/** "Check your image": the photo with its traced lines, what was measured on it, and Confirm. */
@Composable
private fun ReviewCard(vm: PalmViewModel, locale: String) {
    val photo = vm.photo
    val busy = vm.busy != null
    val expected = if (vm.manualHand) vm.hand else null
    val checks = photo?.let { reviewChecks(it, expected) }.orEmpty()
    val warnings = checks.any { it.tone != Tone.OK }

    GlassCard(title = stringResource(R.string.review_title), subtitle = stringResource(R.string.review_subtitle), icon = Icons.Hand) {
        val shape = photo?.let { (it.bitmap.width.toFloat() / it.bitmap.height).coerceIn(0.6f, 16f / 9f) } ?: (3f / 4f)
        Box(Modifier.fillMaxWidth().aspectRatio(shape).clip(CardShape).background(Color.Black).border(1.dp, Faint, CardShape)) {
            val picture = photo?.picture
            if (photo != null && picture != null && !photo.blocking) {
                PalmLineReveal(picture, Modifier.fillMaxSize(), animate = vm.revealing, onDone = { vm.revealing = false })
            } else if (photo != null) {
                val image = remember(photo.bitmap) { photo.bitmap.asImageBitmap() }
                // The photo and its hand points are flipped together, as the camera view was.
                Box(Modifier.fillMaxSize().graphicsLayer { scaleX = if (photo.mirrored) -1f else 1f }) {
                    Image(image, stringResource(R.string.review_image), Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
                    photo.landmarks?.let { points ->
                        // Fit keeps the whole photo, which here has the box's own shape (unless clamped).
                        HandSkeleton(points, if (photo.blocking) Red else Green)
                    }
                }
            }
            if (busy && vm.busy != Busy.PDF) {
                Column(
                    Modifier.fillMaxSize().background(Night.copy(alpha = 0.7f)).padding(16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically),
                ) {
                    Spinner(size = 40.dp)
                    Text(
                        stringResource(
                            when (vm.busy) {
                                Busy.READING -> R.string.review_reading
                                Busy.TRACING -> R.string.photo_tracing
                                else -> R.string.review_checking
                            },
                        ),
                        color = Snow,
                    )
                }
            }
        }

        if (photo != null) {
            if (photo.landmarks == null) Notice(stringResource(R.string.review_no_hand_help), Tone.WARN, title = stringResource(R.string.review_no_hand))
            Stats(vm, photo, expected)
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                for (check in checks) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        val (icon, tint, tone) = when (check.tone) {
                            Tone.OK -> Triple(Icons.Ok, Green, R.string.tone_ok)
                            Tone.WARN -> Triple(Icons.Warn, Amber, R.string.tone_warn)
                            Tone.FAIL -> Triple(Icons.Fail, Red, R.string.tone_fail)
                        }
                        Icon(icon, null, Modifier.padding(top = 2.dp).size(16.dp), tint = tint)
                        val toneName = stringResource(tone)
                        Text(
                            stringResource(check.text),
                            Modifier.semantics { stateDescription = toneName },
                            color = if (check.tone == Tone.OK) Muted else Snow,
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                }
            }
        }

        EqualRow {
            GhostButton(stringResource(R.string.review_retake), { vm.retake() }, Modifier.weight(1f), enabled = vm.busy != Busy.READING, icon = Icons.Retake)
            GoldButton(
                stringResource(
                    when {
                        vm.busy == Busy.READING -> R.string.review_reading
                        warnings && photo?.blocking == false -> R.string.review_confirm_anyway
                        else -> R.string.review_confirm
                    },
                ),
                { vm.confirm(locale) },
                Modifier.weight(1.4f),
                enabled = !busy && photo != null && !photo.blocking && vm.hand != null,
                icon = Icons.Check,
                busy = vm.busy == Busy.READING,
            )
        }
        if (vm.busy == Busy.READING) Text(stringResource(R.string.review_reading_hint), color = Muted, style = MaterialTheme.typography.bodyMedium)
        if (!busy && photo != null) {
            vm.error?.let { Notice(stringResource(it)) }
            when {
                photo.offline -> Notice(stringResource(R.string.error_no_connection))
                photo.blocking -> photo.issue?.let { Notice(stringResource(issueText(it))) }
                vm.hand == null -> Notice(stringResource(R.string.hand_pick), Tone.WARN)
                else -> traceMessage(photo)?.let { Text(stringResource(it), color = Muted, style = MaterialTheme.typography.bodyMedium) }
            }
        }
    }
}

/** The 2 x 2 grid of measurements under the photo. */
@Composable
private fun Stats(vm: PalmViewModel, photo: PalmPhoto, expected: Hand?) {
    val points = photo.landmarks
    val palmSide = points != null && photo.facing != com.palmvision.app.data.Facing.BACK &&
        photo.facing != com.palmvision.app.data.Facing.UNCLEAR && HandChecks.checks(points, expected).palmFacing
    val handText = if (points != null && vm.hand != null) {
        stringResource(if (vm.hand == Hand.LEFT) R.string.hand_left else R.string.hand_right) +
            if (!vm.manualHand) " · " + stringResource(R.string.hand_auto) else ""
    } else "—"
    val orientation = points?.let {
        stringResource(if (palmSide) R.string.review_palm_side else R.string.review_back_side) + " · ${Math.round(HandChecks.rotation(it))}°"
    } ?: "—"
    val score = if (photo.blocking) stringResource(R.string.review_rejected) else "${qualityScore(reviewChecks(photo, expected))}/100"
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        EqualRow {
            Stat(stringResource(R.string.review_detected_hand), handText, Modifier.weight(1f))
            Stat(stringResource(R.string.review_orientation), orientation, Modifier.weight(1f))
        }
        EqualRow {
            Stat(stringResource(R.string.review_landmarks), if (points != null) "21 / 21" else "0 / 21", Modifier.weight(1f))
            Stat(stringResource(R.string.review_quality), score, Modifier.weight(1f), if (photo.blocking) Red else Color.White)
        }
    }
}

@Composable
private fun Stat(label: String, value: String, modifier: Modifier, color: Color = Color.White) {
    Column(modifier.background(Color.White.copy(alpha = 0.03f), ButtonShape).padding(12.dp).semantics(mergeDescendants = true) {}) {
        Text(label, color = Muted, style = MaterialTheme.typography.bodySmall)
        Text(value, color = color, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
    }
}

/** "Which hand?": detected automatically from the palm, or picked by the user. */
@Composable
private fun HandCard(vm: PalmViewModel) {
    val locked = vm.busy == Busy.READING || vm.busy == Busy.TRACING || vm.busy == Busy.CHECKING
    GlassCard(title = stringResource(R.string.hand_title), subtitle = stringResource(R.string.hand_subtitle), icon = Icons.Hand) {
        EqualRow {
            for (h in Hand.entries) {
                val on = vm.hand == h
                Surface(
                    selected = on,
                    onClick = { vm.pickHand(h) },
                    enabled = !locked,
                    modifier = Modifier.weight(1f).semantics { role = Role.RadioButton },
                    shape = ButtonShape,
                    color = if (on) Gold.copy(alpha = 0.1f) else Color.Transparent,
                    contentColor = if (on) Snow else Muted,
                    border = BorderStroke(1.dp, if (on) Gold.copy(alpha = 0.6f) else Faint),
                ) {
                    Column(Modifier.padding(14.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        PalmDrawing(if (on) Gold else Muted, Modifier.width(26.dp).height(36.dp), rightHand = h == Hand.RIGHT, stroke = 14f)
                        Text(stringResource(if (h == Hand.LEFT) R.string.hand_left else R.string.hand_right), fontWeight = FontWeight.Medium, style = MaterialTheme.typography.bodyMedium)
                        if (on && !vm.manualHand) Text(stringResource(R.string.hand_detected).uppercase(), color = Gold, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.sp)
                    }
                }
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                stringResource(if (vm.manualHand) R.string.hand_manual_on else if (vm.hand != null) R.string.hand_auto_on else R.string.hand_auto_waiting),
                Modifier.weight(1f),
                color = Muted,
                style = MaterialTheme.typography.bodySmall,
            )
            if (vm.manualHand) SmallButton(stringResource(R.string.hand_use_auto), { vm.useAutoHand() }, color = Gold)
        }
        Text(stringResource(R.string.hand_note), color = Color.White.copy(alpha = 0.5f), style = MaterialTheme.typography.bodySmall)
    }
}

/** A check in the "Check your image" list. */
class Check(val tone: Tone, @StringRes val text: Int)

/** What was really measured on the photo (the website's reviewChecks). */
fun reviewChecks(photo: PalmPhoto, expected: Hand?): List<Check> {
    val list = mutableListOf<Check>()
    val points = photo.landmarks
    if (points == null) {
        list += Check(Tone.FAIL, R.string.check_no_hand)
    } else {
        val c = HandChecks.checks(points, expected)
        list += Check(Tone.OK, R.string.check_hand)
        list += if (c.inFrame) Check(Tone.OK, R.string.check_in_frame) else Check(Tone.WARN, R.string.check_cut_off)
        list += if (c.sizeOk) Check(Tone.OK, R.string.check_size_ok) else Check(Tone.WARN, R.string.check_small)
        list += if (c.open) Check(Tone.OK, R.string.check_open) else Check(Tone.WARN, R.string.check_not_open)
        // Palm side: only a palm the server clearly confirmed passes.
        list += when {
            photo.facing == com.palmvision.app.data.Facing.BACK -> Check(Tone.FAIL, R.string.check_back_of_hand)
            photo.facing == com.palmvision.app.data.Facing.UNCLEAR -> Check(Tone.FAIL, R.string.check_palm_unclear)
            expected != null && !c.palmFacing -> Check(Tone.WARN, R.string.check_back_or_wrong_hand)
            else -> Check(Tone.OK, R.string.check_palm_facing)
        }
    }
    if (photo.issue == Issue.TOO_SMALL) list += Check(Tone.FAIL, R.string.check_low_res)
    list += when (photo.quality) {
        com.palmvision.app.vision.Quality.TOO_DARK -> Check(Tone.FAIL, R.string.check_too_dark)
        com.palmvision.app.vision.Quality.TOO_BRIGHT -> Check(Tone.FAIL, R.string.check_too_bright)
        else -> Check(Tone.OK, R.string.check_light_ok)
    }
    list += if (photo.quality == com.palmvision.app.vision.Quality.BLURRY) Check(Tone.WARN, R.string.check_blurry) else Check(Tone.OK, R.string.check_sharp)
    return list
}

/** 0..100 summary of the checks: each warning costs 12 points, each problem 30. */
fun qualityScore(checks: List<Check>): Int {
    var lost = 0
    for (check in checks) lost += if (check.tone == Tone.FAIL) 30 else if (check.tone == Tone.WARN) 12 else 0
    return (100 - lost).coerceAtLeast(0)
}

@StringRes
fun issueText(issue: Issue) = when (issue) {
    Issue.TOO_SMALL -> R.string.quality_too_small
    Issue.TOO_DARK -> R.string.quality_too_dark
    Issue.TOO_BRIGHT -> R.string.quality_too_bright
    Issue.BLURRY -> R.string.quality_blurry
    Issue.NO_HAND -> R.string.quality_no_hand
    Issue.BACK_OF_HAND -> R.string.quality_back_of_hand
    Issue.PALM_UNCLEAR -> R.string.quality_palm_unclear
}

/** What to say about the traced lines. The fate line is often missing, so only the main three count. */
@StringRes
private fun traceMessage(photo: PalmPhoto): Int? {
    val main = photo.trace?.confidence?.filterKeys { it != LineKey.FATE }?.values ?: return null
    return when {
        Confidence.NONE in main -> R.string.photo_unclear
        Confidence.UNCERTAIN in main -> R.string.photo_estimated
        else -> R.string.photo_traced
    }
}
