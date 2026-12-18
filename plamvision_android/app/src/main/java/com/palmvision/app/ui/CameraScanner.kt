package com.palmvision.app.ui

import android.content.Context
import android.graphics.Bitmap
import android.os.SystemClock
import android.util.Log
import android.util.Size
import androidx.annotation.StringRes
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.lifecycle.awaitInstance
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size as GSize
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.palmvision.app.R
import com.palmvision.app.data.Hand
import com.palmvision.app.data.Pt
import com.palmvision.app.vision.HandChecks
import com.palmvision.app.vision.HandDetector
import com.palmvision.app.vision.Hint
import com.palmvision.app.vision.Images
import java.util.concurrent.Executors
import kotlinx.coroutines.CancellationException

private const val TAG = "PalmVision"

/** Pairs of hand landmarks joined by a bone. */
private val BONES = listOf(
    0 to 1, 1 to 2, 2 to 3, 3 to 4, 0 to 5, 5 to 6, 6 to 7, 7 to 8, 5 to 9, 9 to 10, 10 to 11, 11 to 12,
    9 to 13, 13 to 14, 14 to 15, 15 to 16, 13 to 17, 17 to 18, 18 to 19, 19 to 20, 0 to 17,
)

/** Hints that mean "a hand is there but not in position yet". */
private val HAND_ISSUES = setOf(Hint.WHOLE_HAND, Hint.MOVE_CLOSER, Hint.OPEN_HAND, Hint.WRONG_HAND)

/** The palm guide: rounded more at the fingers than at the wrist. */
private val GuideShape = RoundedCornerShape(topStartPercent = 40, topEndPercent = 40, bottomEndPercent = 30, bottomStartPercent = 30)

/** What the camera sees right now. [progress] (0..1) fills the auto-capture ring. */
class LiveFrame(val hint: Hint, val points: List<Pt>?, val progress: Float = 0f, val side: Hand? = null, val capture: Boolean = false) {
    /** The first three stages of the scan progress. */
    val step get() = when {
        points == null -> ScanStep.WAITING
        hint in HAND_ISSUES -> ScanStep.DETECTING
        hint == Hint.READY -> ScanStep.QUALITY
        else -> ScanStep.DETECTED
    }
}

/**
 * Live camera that guides the hand into the palm outline, then takes the photo by itself.
 * [expected] is the hand the user picked; with none, any palm is accepted and [onSide] reports
 * which hand is on camera. [turn] is an extra clockwise rotation in degrees, for cameras that show a
 * sideways picture (such as laptop webcams).
 *
 * Like the website, frames are checked unmirrored (the palm side and the lines depend on the real hand).
 * Only what's shown is mirrored: front cameras and webcams start mirrored, the rear camera as is, and
 * "Flip camera view" swaps it. [onPhoto] gets whether the view was mirrored, so the review matches it.
 */
@Composable
fun CameraView(
    hand: Hand?,
    auto: Boolean,
    turn: Int,
    front: Boolean,
    onRotate: () -> Unit,
    onSwitch: () -> Unit,
    onFrame: (LiveFrame?) -> Unit,
    onSide: (Hand) -> Unit,
    onPhoto: (Bitmap, Boolean) -> Unit,
    onError: () -> Unit,
) {
    // A different camera starts from scratch (and from its own mirror setting, as on the website).
    key(front) { Scanner(hand, auto, turn, front, onRotate, onSwitch, onFrame, onSide, onPhoto, onError) }
}

@Composable
private fun Scanner(
    hand: Hand?,
    auto: Boolean,
    turn: Int,
    front: Boolean,
    onRotate: () -> Unit,
    onSwitch: () -> Unit,
    onFrame: (LiveFrame?) -> Unit,
    onSide: (Hand) -> Unit,
    onPhoto: (Bitmap, Boolean) -> Unit,
    onError: () -> Unit,
) {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val haptics = LocalHapticFeedback.current
    val photoTaken by rememberUpdatedState(onPhoto)
    val failed by rememberUpdatedState(onError)
    val frameSeen by rememberUpdatedState(onFrame)
    val sideSeen by rememberUpdatedState(onSide)
    // Only a hand the user picked is checked; in auto mode the camera can't tell palm from back.
    val expected by rememberUpdatedState(if (auto) null else hand)

    val mainExecutor = remember { ContextCompat.getMainExecutor(context) }
    val worker = remember { Executors.newSingleThreadExecutor() }
    val previewView = remember {
        PreviewView(context).apply {
            scaleType = PreviewView.ScaleType.FILL_CENTER
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE // a TextureView: the other kind can't be rotated
        }
    }
    val capture = remember {
        ImageCapture.Builder()
            .setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY)
            .setResolutionSelector(
                ResolutionSelector.Builder()
                    .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                    .setResolutionStrategy(
                        ResolutionStrategy(Size(2048, 1536), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER),
                    )
                    .build(),
            )
            .build()
    }
    var camera by remember { mutableStateOf<Camera?>(null) }
    var torch by remember { mutableStateOf(false) }
    var canSwitch by remember { mutableStateOf(false) }
    // The preview of a front camera is a mirror image, so the real picture turns the other way.
    val mirrored = camera?.cameraInfo?.lensFacing == CameraSelector.LENS_FACING_FRONT
    val imageTurn by rememberUpdatedState(if (mirrored) -turn else turn)
    // What the user sees, as on the website: front cameras and webcams are shown like a mirror (an
    // emulator's camera is the computer's webcam), the rear camera as is. Null until the user flips it.
    var flipped by remember { mutableStateOf<Boolean?>(null) }
    val shownMirrored = flipped ?: (mirrored || IS_EMULATOR)
    val photoMirrored by rememberUpdatedState(shownMirrored)
    var capturing by remember { mutableStateOf(false) }
    var frame by remember { mutableStateOf(LiveFrame(Hint.LOADING, null)) }
    var flashes by remember { mutableIntStateOf(0) }

    fun takePhoto() {
        if (capturing || camera == null) return
        capturing = true
        flashes++
        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
        capture.takePicture(
            worker,
            object : ImageCapture.OnImageCapturedCallback() {
                override fun onCaptureSuccess(image: ImageProxy) {
                    val bitmap = image.use { Images.rotate(Images.scaleDown(it.toBitmap(), Images.MAX_SIDE), it.imageInfo.rotationDegrees + imageTurn) }
                    val shown = photoMirrored
                    mainExecutor.execute { photoTaken(bitmap, shown) }
                }

                override fun onError(exception: ImageCaptureException) {
                    Log.w(TAG, "Capture failed", exception)
                    mainExecutor.execute { failed() }
                }
            },
        )
    }

    LaunchedEffect(owner) {
        try {
            val provider = ProcessCameraProvider.awaitInstance(context)
            val cameras = listOf(CameraSelector.DEFAULT_BACK_CAMERA, CameraSelector.DEFAULT_FRONT_CAMERA).filter(provider::hasCamera)
            val selector = (if (front) cameras.lastOrNull() else cameras.firstOrNull()) ?: error("No camera")
            canSwitch = cameras.size > 1
            val ratio = ResolutionSelector.Builder()
                .setAspectRatioStrategy(AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY)
                .build()
            val preview = Preview.Builder().setResolutionSelector(ratio).build()
            preview.surfaceProvider = previewView.surfaceProvider
            val analysis = ImageAnalysis.Builder()
                .setResolutionSelector(ratio)
                .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .build()
            val analyzer = FrameAnalyzer(context.applicationContext, { expected }, { imageTurn }) { next ->
                mainExecutor.execute {
                    frame = next
                    frameSeen(next)
                    next.side?.let(sideSeen)
                    if (next.capture) takePhoto()
                }
            }
            analysis.setAnalyzer(worker, analyzer)
            try {
                provider.unbindAll()
                camera = provider.bindToLifecycle(owner, selector, preview, capture, analysis)
                kotlinx.coroutines.awaitCancellation()
            } finally {
                frameSeen(null)
                analysis.clearAnalyzer()
                provider.unbind(preview, capture, analysis)
                worker.execute { analyzer.close() } // on the thread that uses the detector
                worker.shutdown()
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "Camera failed", e)
            failed()
        }
    }

    val locked = frame.hint == Hint.READY
    val live = camera != null
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        val sideways = turn % 180 != 0
        BoxWithConstraints(
            Modifier.fillMaxWidth()
                .aspectRatio(3f / 4f)
                .clip(CardShape)
                .background(Color.Black)
                .border(1.dp, Faint, CardShape)
                .semantics { contentDescription = context.getString(R.string.camera_preview) },
            contentAlignment = Alignment.Center,
        ) {
            // The view keeps its own upright 3:4 shape and is turned as a whole.
            val (w, h) = if (sideways) maxHeight to maxWidth else maxWidth to maxHeight
            // The preview mirrors a front camera by itself; flip it again where the shown view differs.
            AndroidView({ previewView }, Modifier.requiredSize(w, h).graphicsLayer { scaleX = if (shownMirrored != mirrored) -1f else 1f }.rotate(turn.toFloat()))
            frame.points?.let { points ->
                HandSkeleton(if (shownMirrored) points.map { Pt(1 - it.x, it.y) } else points, if (locked) Green else Violet)
            }
            if (live) {
                GuideFrame(locked)
                if (frame.progress > 0f) CaptureRing(frame.progress)
            } else {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Spinner(size = 34.dp)
                    Text(stringResource(R.string.camera_requesting), color = Muted, style = MaterialTheme.typography.bodyMedium)
                }
            }
            if (live) {
                FlowRow(Modifier.align(Alignment.TopStart).padding(10.dp).padding(end = 52.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (frame.hint == Hint.LOADING) {
                        Chip(stringResource(R.string.camera_loading_model), Muted)
                    } else {
                        Chip(stringResource(stepName(frame.step.coerceAtMost(ScanStep.DETECTED))), if (locked) GreenLight else if (frame.points != null) Gold else Muted)
                    }
                    if (hand != null) {
                        Chip(stringResource(if (hand == Hand.LEFT) R.string.hand_left else R.string.hand_right) + if (auto) " · " + stringResource(R.string.hand_auto) else "", Muted)
                    }
                }
            }
            if (camera?.cameraInfo?.hasFlashUnit() == true) {
                val label = stringResource(if (torch) R.string.photo_light_off else R.string.photo_light_on)
                Surface(
                    onClick = {
                        torch = !torch
                        camera?.cameraControl?.enableTorch(torch)
                    },
                    modifier = Modifier.align(Alignment.TopEnd).padding(10.dp).size(44.dp).semantics { contentDescription = label },
                    shape = CircleShape,
                    color = if (torch) Color(0xFFFFD54A) else Night.copy(alpha = 0.8f),
                    contentColor = if (torch) Night else Color.White,
                    border = if (torch) null else BorderStroke(1.dp, Faint),
                ) { Box(contentAlignment = Alignment.Center) { Icon(Icons.Bolt, null, Modifier.size(20.dp)) } }
            }
            if (live) {
                // "Flip camera view" (the website's round button), under the light when there is one.
                val hasTorch = camera?.cameraInfo?.hasFlashUnit() == true
                val label = stringResource(R.string.camera_flip)
                Surface(
                    checked = shownMirrored,
                    onCheckedChange = { flipped = it },
                    modifier = Modifier.align(Alignment.TopEnd).padding(top = if (hasTorch) 62.dp else 10.dp, end = 10.dp).size(44.dp)
                        .semantics { contentDescription = label },
                    enabled = !capturing,
                    shape = CircleShape,
                    color = if (shownMirrored) Color.White.copy(alpha = 0.85f) else Color.Black.copy(alpha = 0.45f),
                    contentColor = if (shownMirrored) Night else Color.White,
                ) { Box(contentAlignment = Alignment.Center) { Icon(Icons.Flip, null, Modifier.size(20.dp)) } }
            }
            Flash(flashes)
        }

        Text(
            if (!live) "" else if (frame.progress > 0f) stringResource(R.string.camera_auto_capturing)
            else stringResource(hintText(frame.hint), stringResource(if (hand == Hand.RIGHT) R.string.side_right else R.string.side_left)),
            Modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
            color = if (locked) GreenLight else Muted,
            style = MaterialTheme.typography.bodyMedium,
            minLines = 2,
        )
        GoldButton(stringResource(R.string.camera_capture), ::takePhoto, Modifier.fillMaxWidth(), enabled = live && !capturing, icon = Icons.Camera)
        EqualRow {
            if (canSwitch) GhostButton(stringResource(R.string.camera_switch), onSwitch, Modifier.weight(1f), enabled = !capturing, icon = Icons.Switch)
            GhostButton(stringResource(R.string.camera_rotate), onRotate, Modifier.weight(1f), enabled = !capturing, icon = Icons.Rotate)
        }
    }
}

/** Dashed palm outline with a soft beam travelling down through it; turns green when the palm is locked. */
@Composable
private fun GuideFrame(locked: Boolean) {
    val beam = rememberInfiniteTransition(label = "beam")
    val t by beam.animateFloat(0f, 1f, infiniteRepeatable(tween(3200, easing = FastOutSlowInEasing), RepeatMode.Restart), label = "beamPos")
    val color by androidx.compose.animation.animateColorAsState(if (locked) Green.copy(alpha = 0.8f) else Color.White.copy(alpha = 0.3f), label = "guide")
    Box(
        Modifier.fillMaxHeight(0.82f)
            .aspectRatio(3f / 4f)
            .drawWithContent {
                val outline = GuideShape.createOutline(size, layoutDirection, this)
                val stroke = 2.dp.toPx()
                drawOutline(outline, color, style = Stroke(stroke, pathEffect = PathEffect.dashPathEffect(floatArrayOf(stroke * 4, stroke * 3))))
            }
            .clip(GuideShape),
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val h = 64.dp.toPx()
            val top = -h + (size.height + h) * t
            val alpha = when {
                t < 0.1f -> t / 0.1f
                t > 0.9f -> (1 - t) / 0.1f
                else -> 1f
            }
            drawRect(
                Brush.verticalGradient(listOf(Color.Transparent, Gold.copy(alpha = 0.4f * alpha)), top, top + h),
                Offset(0f, top),
                GSize(size.width, h),
            )
        }
    }
}

/** Ring that fills while the palm is held still; the photo is taken when it is full. */
@Composable
private fun CaptureRing(progress: Float) {
    val shown by animateFloatAsState(progress, tween(200), label = "ring")
    Canvas(Modifier.size(96.dp)) {
        val stroke = 6.dp.toPx()
        val r = size.minDimension / 2 - stroke
        drawCircle(Color.Black.copy(alpha = 0.35f), r)
        drawCircle(Color.White.copy(alpha = 0.2f), r, style = Stroke(stroke))
        drawArc(Green, -90f, 360f * shown, false, Offset(stroke, stroke), GSize(r * 2, r * 2), style = Stroke(stroke, cap = StrokeCap.Round))
    }
}

/** White flash when a photo is taken. */
@Composable
private fun Flash(count: Int) {
    if (count == 0) return
    val alpha = remember(count) { Animatable(0.9f) }
    LaunchedEffect(count) { alpha.animateTo(0f, tween(350)) }
    Box(Modifier.fillMaxSize().background(Color.White.copy(alpha = alpha.value)))
}

@Composable
private fun Chip(text: String, color: Color) {
    Text(
        text,
        Modifier.background(Night.copy(alpha = 0.8f), CircleShape).border(1.dp, Faint, CircleShape).padding(horizontal = 10.dp, vertical = 4.dp),
        color = color,
        fontWeight = FontWeight.Medium,
        style = MaterialTheme.typography.bodySmall,
    )
}

/** The detected hand's joints and bones, drawn over the camera picture or the photo. */
@Composable
fun HandSkeleton(points: List<Pt>, color: Color, modifier: Modifier = Modifier) {
    Canvas(modifier.fillMaxSize()) {
        fun at(i: Int) = Offset(points[i].x * size.width, points[i].y * size.height)
        for ((a, b) in BONES) drawLine(color, at(a), at(b), 2.dp.toPx(), alpha = 0.7f)
        for (i in points.indices) drawCircle(color, 4.dp.toPx(), at(i))
    }
}

@StringRes
private fun hintText(hint: Hint) = when (hint) {
    Hint.LOADING -> R.string.live_loading
    Hint.NO_HAND -> R.string.live_no_hand
    Hint.WHOLE_HAND -> R.string.live_whole_hand
    Hint.MOVE_CLOSER -> R.string.live_move_closer
    Hint.OPEN_HAND -> R.string.live_open_hand
    Hint.WRONG_HAND -> R.string.live_wrong_hand
    Hint.TOO_DARK -> R.string.live_too_dark
    Hint.TOO_BRIGHT -> R.string.live_too_bright
    Hint.HOLD_STILL -> R.string.live_hold_still
    Hint.BLURRY -> R.string.live_blurry
    Hint.READY -> R.string.live_ready
}

/** Checks camera frames, on a background thread, until the palm is steady and clear. */
private class FrameAnalyzer(
    private val context: Context,
    private val expected: () -> Hand?,
    private val turn: () -> Int,
    private val onFrame: (LiveFrame) -> Unit,
) : ImageAnalysis.Analyzer, AutoCloseable {

    private var detector: HandDetector? = null
    private var detectorFailed = false
    private val startedAt = SystemClock.elapsedRealtime()
    private var lastCheck = 0L
    private var previous: List<Pt>? = null
    private var goodFrames = 0
    private var side: Hand? = null
    private var sideFrames = 0
    private var done = false

    override fun analyze(image: ImageProxy) = image.use {
        val now = SystemClock.elapsedRealtime()
        if (done || detectorFailed || now - lastCheck < CHECK_MS) return@use
        lastCheck = now
        try {
            check(Images.rotate(Images.scaleDown(it.toBitmap(), 480), it.imageInfo.rotationDegrees + turn()), now)
        } catch (e: RuntimeException) {
            // MediaPipe doesn't work on this phone: the user can still press "Capture".
            Log.w(TAG, "Hand detector failed", e)
            detectorFailed = true
            onFrame(LiveFrame(Hint.NO_HAND, null))
        }
    }

    private fun check(bitmap: Bitmap, now: Long) {
        val detector = detector ?: HandDetector(context, live = true).also { detector = it }
        val gray = Images.gray(Images.scaleDown(bitmap, 340))
        val mean = Images.brightness(gray)
        val points = detector.detect(bitmap, now)
        val problem = HandChecks.problem(points, expected())
        val hint = when {
            mean < Images.DARK_MEAN -> Hint.TOO_DARK
            mean > Images.BRIGHT_MEAN -> Hint.TOO_BRIGHT
            problem != null || points == null -> problem ?: Hint.NO_HAND
            HandChecks.motion(points, previous) > STILL -> Hint.HOLD_STILL
            // Some cameras never look sharp on smooth skin: stop insisting after a while.
            now - startedAt < BLURRY_GRACE_MS && Images.sharpness(gray, points) < Images.LIVE_BLUR_VARIANCE -> Hint.BLURRY
            else -> Hint.READY
        }
        previous = points
        // Auto hand: report a side only once it has been the same for a moment (no flicker).
        var stableSide: Hand? = null
        if (points != null) {
            val seen = HandChecks.sideOf(points)
            sideFrames = if (seen == side) sideFrames + 1 else 1
            side = seen
            if (sideFrames >= SIDE_CHECKS) stableSide = seen
        }
        goodFrames = if (hint == Hint.READY) goodFrames + 1 else (goodFrames - 1).coerceAtLeast(0)
        done = goodFrames >= READY_CHECKS
        onFrame(LiveFrame(hint, points, goodFrames / READY_CHECKS.toFloat(), stableSide, capture = done))
    }

    override fun close() {
        done = true
        detector?.close()
        detector = null
    }

    private companion object {
        const val CHECK_MS = 200
        const val READY_CHECKS = 6 // about 1.2 seconds, as on the website
        const val SIDE_CHECKS = 3
        const val STILL = 0.02f
        const val BLURRY_GRACE_MS = 8000
    }
}

/** True on the Android emulator, whose camera is the computer's webcam. */
private val IS_EMULATOR = android.os.Build.HARDWARE.let { it == "ranchu" || it == "goldfish" || it == "virtio" } ||
    android.os.Build.FINGERPRINT.contains("generic") || android.os.Build.PRODUCT.contains("sdk_") ||
    android.os.Build.MODEL.contains("Emulator") || android.os.Build.MODEL.contains("Android SDK built for x86")
