package com.palmvision.app

import android.app.Application
import android.graphics.Bitmap
import android.net.Uri
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.palmvision.app.data.ApiException
import com.palmvision.app.data.CompatPerson
import com.palmvision.app.data.CompatResult
import com.palmvision.app.data.PalmApi
import com.palmvision.app.data.PalmChecker
import com.palmvision.app.data.PalmPhoto
import com.palmvision.app.data.Relation
import com.palmvision.app.vision.Images
import java.io.IOException
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** How the two people are compared. */
enum class CompatMode { DATES, PALMS }

/** One side of the compatibility form. */
class CompatInput {
    var name by mutableStateOf("")
    var birth by mutableStateOf<LocalDate?>(null)
    var photo by mutableStateOf<PalmPhoto?>(null)
    var checking by mutableStateOf(false)
    /** The photo couldn't be opened. */
    var unreadable by mutableStateOf(false)
    var job: Job? = null

    fun ready(mode: CompatMode) = when (mode) {
        CompatMode.DATES -> birth != null
        CompatMode.PALMS -> photo?.blocking == false && !checking
    }
}

/** The compatibility screen: the website's three-step form, then the result. */
class CompatViewModel(app: Application) : AndroidViewModel(app) {

    var relation by mutableStateOf<Relation?>(null)
        private set
    var mode by mutableStateOf(CompatMode.DATES)
    val a = CompatInput()
    val b = CompatInput()

    var sending by mutableStateOf(false)
        private set
    var result by mutableStateOf<CompatResult?>(null)
        private set
    /** A server error code, such as "rate_limited". */
    var error by mutableStateOf<String?>(null)
        private set

    private var job: Job? = null

    fun pickRelation(value: Relation) {
        relation = value
        error = null
    }

    val ready get() = relation != null && a.ready(mode) && b.ready(mode) && !sending

    /** Checks a palm photo for one person, from the camera or the gallery. */
    fun usePhoto(person: CompatInput, checker: PalmChecker, bitmap: Bitmap, mirrored: Boolean) = loadPhoto(person, checker, mirrored) { bitmap }

    fun useGalleryPhoto(person: CompatInput, checker: PalmChecker, uri: Uri) = loadPhoto(person, checker) {
        withContext(Dispatchers.IO) { Images.load(getApplication(), uri) }
    }

    private fun loadPhoto(person: CompatInput, checker: PalmChecker, mirrored: Boolean = false, source: suspend () -> Bitmap?) {
        person.job?.cancel()
        person.photo = null
        person.unreadable = false
        person.checking = true
        error = null
        person.job = viewModelScope.launch {
            val raw = source()
            person.photo = raw?.let { checker.load(it).copy(mirrored = mirrored) }
            person.unreadable = raw == null
            person.checking = false
        }
    }

    fun clearPhoto(person: CompatInput) {
        person.job?.cancel()
        person.checking = false
        person.photo = null
        person.unreadable = false
    }

    fun submit(api: PalmApi, locale: String) {
        val relation = relation ?: return
        if (!ready) return
        fun person(p: CompatInput) = CompatPerson(
            name = p.name,
            birth = if (mode == CompatMode.DATES) p.birth.toString() else null,
            photo = if (mode == CompatMode.PALMS) p.photo else null,
        )
        job?.cancel()
        error = null
        sending = true
        job = viewModelScope.launch {
            try {
                result = api.compatibility(relation, person(a), person(b), locale)
            } catch (e: ApiException) {
                error = e.code
            } catch (e: IOException) {
                Log.w("PalmVision", "Network error", e)
                error = "no_connection"
            }
            sending = false
        }
    }

    /** Back from the result returns to the filled-in form. Returns false when the screen should close. */
    fun back(): Boolean = when {
        sending -> {
            job?.cancel()
            sending = false
            true
        }
        result != null -> {
            result = null
            true
        }
        else -> false
    }

    /** Clears everything for a new comparison. */
    fun startOver() {
        job?.cancel()
        sending = false
        result = null
        error = null
        relation = null
        for (p in listOf(a, b)) {
            clearPhoto(p)
            p.name = ""
            p.birth = null
        }
    }
}
