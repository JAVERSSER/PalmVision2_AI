package com.palmvision.app

import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.util.Log
import androidx.annotation.StringRes
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.palmvision.app.data.ApiErrors
import com.palmvision.app.data.ApiException
import com.palmvision.app.data.Facing
import com.palmvision.app.data.Focus
import com.palmvision.app.data.Hand
import com.palmvision.app.data.History
import com.palmvision.app.data.HistoryEntry
import com.palmvision.app.data.PalmApi
import com.palmvision.app.data.PalmChecker
import com.palmvision.app.data.PalmPhoto
import com.palmvision.app.data.PalmPicture
import com.palmvision.app.data.Reading
import com.palmvision.app.data.Sign
import com.palmvision.app.vision.HandChecks
import com.palmvision.app.vision.Images
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

enum class Screen { HOME, SCAN, RESULT, HISTORY, ZODIAC, SIGN, COMPAT, HOROSCOPE, CHART }

/** How the photo is taken on the scan screen. */
enum class ScanMode { CAMERA, UPLOAD }

/** Long work in progress. */
enum class Busy { CHECKING, TRACING, READING, PDF }

/** Holds the whole app: scan, reading and history. Survives rotation and language changes. */
class PalmViewModel(app: Application) : AndroidViewModel(app) {

    private val prefs = app.getSharedPreferences("settings", Context.MODE_PRIVATE)

    var server by mutableStateOf(prefs.getString("server", null) ?: BuildConfig.DEFAULT_SERVER)
        private set
    val api = PalmApi { server }
    val checker = PalmChecker(app, api)
    private val store = History(app)

    var screen by mutableStateOf(Screen.HOME)
        private set
    var mode by mutableStateOf(ScanMode.CAMERA)

    /** The hand to read. Detected from the palm until the user picks one ([manualHand]). */
    var hand by mutableStateOf<Hand?>(null)
        private set
    var manualHand by mutableStateOf(false)
        private set

    /** The photo being reviewed. */
    var photo by mutableStateOf<PalmPhoto?>(null)
        private set
    /** The finished trace is being drawn for the first time. */
    var revealing by mutableStateOf(false)
    var busy by mutableStateOf<Busy?>(null)
        private set

    /** The reading on the result screen, and the palm it shows. */
    var reading by mutableStateOf<Reading?>(null)
        private set
    var picture by mutableStateOf<PalmPicture?>(null)
        private set
    /** The history entry on the result screen, if it was opened from history. */
    var openedFromHistory by mutableStateOf<String?>(null)
        private set

    /** Saved readings (null while loading) and whether new ones are saved. */
    var history by mutableStateOf<List<HistoryEntry>?>(null)
        private set
    var historyEnabled by mutableStateOf(true)
        private set

    /** How the user set up the scan camera: extra clockwise turn in degrees, and which camera. */
    var cameraTurn by mutableStateOf(prefs.getInt("cameraTurn", 0))
        private set
    var frontCamera by mutableStateOf(prefs.getBoolean("frontCamera", false))
        private set

    /** Error message to show on the current screen. */
    @get:StringRes
    var error by mutableStateOf<Int?>(null)

    /** A finished PDF waiting to be saved, and whether the last one was. */
    var pdf by mutableStateOf<ByteArray?>(null)
        private set
    var pdfSaved by mutableStateOf(false)
        private set

    private var job: Job? = null

    /** The sign lesson on screen, and the user's own sign (saved on this phone, like the website's "my sign"). */
    var sign by mutableStateOf(Sign.ARIES)
        private set
    var mySign by mutableStateOf(Sign.of(prefs.getString("mySign", null)))
        private set

    init {
        refreshHistory()
    }

    fun saveServer(address: String) {
        server = address
        prefs.edit().putString("server", address).apply()
    }

    fun rotateCamera() {
        cameraTurn = (cameraTurn + 90) % 360
        prefs.edit().putInt("cameraTurn", cameraTurn).apply()
    }

    fun switchCamera() {
        frontCamera = !frontCamera
        prefs.edit().putBoolean("frontCamera", frontCamera).apply()
    }

    suspend fun testServer(address: String) = api.test(address)

    fun openSign(value: Sign) {
        sign = value
        show(Screen.SIGN)
    }

    /** Where Back goes from the horoscope: the lesson it was opened from, or home. */
    private var horoscopeFrom = Screen.HOME

    /** Opens the daily horoscope for [value], or for the user's own sign. */
    fun openHoroscope(value: Sign? = null) {
        sign = value ?: mySign ?: sign
        horoscopeFrom = if (screen == Screen.SIGN) Screen.SIGN else Screen.HOME
        show(Screen.HOROSCOPE)
    }

    /** Another sign on the horoscope screen. */
    fun selectSign(value: Sign) {
        sign = value
    }

    fun saveMySign(value: Sign?) {
        mySign = value
        prefs.edit().putString("mySign", value?.key).apply()
    }

    /** Opens the scanner for a new palm. */
    fun startScan() {
        cancel()
        hand = null
        manualHand = false
        photo = null
        revealing = false
        mode = ScanMode.CAMERA
        show(Screen.SCAN)
    }

    fun show(next: Screen) {
        error = null
        if (next != Screen.RESULT) pdfSaved = false
        screen = next
    }

    fun back() {
        when {
            busy != null -> cancel()
            screen == Screen.SCAN && photo != null -> retake()
            screen == Screen.RESULT && openedFromHistory != null -> show(Screen.HISTORY)
            screen == Screen.SIGN -> show(Screen.ZODIAC)
            screen == Screen.HOROSCOPE -> show(horoscopeFrom)
            else -> show(Screen.HOME)
        }
    }

    fun cancel() {
        job?.cancel()
        busy = null
    }

    /** The user picks the hand: auto-detect stops. */
    fun pickHand(value: Hand) {
        manualHand = true
        hand = value
    }

    /** Back to auto-detect, taking the hand from the current photo if it shows a palm. */
    fun useAutoHand() {
        manualHand = false
        photo?.let { p -> if (p.landmarks != null && p.facing == Facing.PALM) hand = HandChecks.sideOf(p.landmarks) }
    }

    /** The live camera saw the same hand for a moment (auto mode only). */
    fun handSeen(value: Hand) {
        if (!manualHand) hand = value
    }

    fun retake() {
        cancel()
        photo = null
        revealing = false
        error = null
    }

    /** A camera photo; [mirrored] says whether the camera view was shown flipped, so the review matches it. */
    fun usePhoto(bitmap: Bitmap, mirrored: Boolean) = loadPhoto(mirrored) { bitmap }

    fun useGalleryPhoto(uri: Uri) = loadPhoto {
        withContext(Dispatchers.IO) { Images.load(getApplication(), uri) }
    }

    private fun loadPhoto(mirrored: Boolean = false, source: suspend () -> Bitmap?) = run(Busy.CHECKING) {
        photo = null
        revealing = false
        val raw = source()
        if (raw == null) {
            error = R.string.quality_unreadable
            return@run
        }
        val (bitmap, quality) = checker.prepare(raw)
        if (checker.unusable(quality)) {
            photo = PalmPhoto(bitmap, quality, mirrored = mirrored)
            return@run
        }
        busy = Busy.TRACING
        val checked = checker.check(bitmap, quality).copy(mirrored = mirrored)
        if (!manualHand && checked.landmarks != null && checked.facing == Facing.PALM) hand = HandChecks.sideOf(checked.landmarks)
        revealing = checked.trace != null && !checked.blocking
        photo = checked
    }

    /** Sends the confirmed scan for reading. Like the website, the reading covers personality and strengths. */
    fun confirm(locale: String) {
        val photo = photo ?: return
        val hand = hand ?: return
        if (photo.blocking) return
        run(Busy.READING) {
            try {
                val result = api.readPalm(photo, hand, Focus.PERSONALITY, locale)
                // Don't draw lines that the reading says aren't there.
                val shown = photo.picture?.hide(result.visible.filterValues { !it }.keys)
                val id = withContext(Dispatchers.IO) { store.add(hand, result, shown) }
                if (id != null) refreshHistory()
                showResult(result, shown, fromHistory = null)
                this@PalmViewModel.photo = null
            } catch (e: ApiException) {
                if (e.code in ApiErrors.PHOTO) {
                    // Back to the camera with a friendly explanation.
                    this@PalmViewModel.photo = null
                }
                error = ApiErrors.text(e.code)
            }
        }
    }

    private fun showResult(result: Reading, shown: PalmPicture?, fromHistory: String?) {
        reading = result
        picture = shown
        openedFromHistory = fromHistory
        pdf = null
        show(Screen.RESULT)
    }

    // History.

    fun refreshHistory() {
        viewModelScope.launch {
            val (entries, on) = withContext(Dispatchers.IO) { store.list() to store.enabled }
            history = entries
            historyEnabled = on
        }
    }

    fun setKeepHistory(on: Boolean) {
        historyEnabled = on
        viewModelScope.launch(Dispatchers.IO) { store.enabled = on }
    }

    fun openHistory(entry: HistoryEntry) {
        viewModelScope.launch {
            val bitmap = withContext(Dispatchers.IO) { store.photo(entry.id) }
            showResult(entry.reading, bitmap?.let { PalmPicture(it, entry.lines, entry.confidence, entry.mirrored) }, fromHistory = entry.id)
        }
    }

    fun deleteHistory(id: String) {
        history = history?.filterNot { it.id == id }
        viewModelScope.launch {
            withContext(Dispatchers.IO) { store.delete(id) }
            refreshHistory()
        }
    }

    fun clearHistory() {
        history = emptyList()
        viewModelScope.launch {
            withContext(Dispatchers.IO) { store.clear() }
            refreshHistory()
        }
    }

    // PDF.

    /** Makes a PDF of [target]: the palm reading on screen, or a compatibility reading. */
    fun makePdf(target: Reading? = reading) {
        val reading = target ?: return
        pdfSaved = false
        run(Busy.PDF) {
            try {
                pdf = api.pdf(reading)
            } catch (e: ApiException) {
                error = ApiErrors.text(e.code)
            }
        }
    }

    /** Writes the PDF to the file the user picked, or drops it if they picked none. */
    fun savePdf(uri: Uri?) {
        val bytes = pdf ?: return
        pdf = null
        if (uri == null) return
        viewModelScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    val out = getApplication<Application>().contentResolver.openOutputStream(uri) ?: throw IOException("No stream")
                    out.use { it.write(bytes) }
                }
                pdfSaved = true
            } catch (e: IOException) {
                Log.w(TAG, "Saving the PDF failed", e)
                error = R.string.error_generic
            }
        }
    }

    /** Runs one piece of long work, replacing any other. */
    private fun run(kind: Busy, work: suspend () -> Unit) {
        job?.cancel()
        error = null
        busy = kind
        job = viewModelScope.launch {
            try {
                work()
            } catch (e: IOException) {
                Log.w(TAG, "Network error", e)
                error = R.string.error_no_connection
            }
            // Not reached when cancelled: cancel() or the next run() already set `busy`.
            busy = null
        }
    }

    private companion object {
        const val TAG = "PalmVision"
    }
}
