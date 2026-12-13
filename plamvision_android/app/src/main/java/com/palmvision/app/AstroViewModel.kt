package com.palmvision.app

import android.app.Application
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.palmvision.app.data.ApiException
import com.palmvision.app.data.BirthChart
import com.palmvision.app.data.DailyHoroscope
import com.palmvision.app.data.PalmApi
import com.palmvision.app.data.Sign
import java.io.IOException
import java.time.LocalDate
import java.time.LocalTime
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

/** The daily horoscope and the birth chart: both only ask the website and show the answer. */
class AstroViewModel(app: Application) : AndroidViewModel(app) {

    // Daily horoscope.

    var horoscope by mutableStateOf<DailyHoroscope?>(null)
        private set
    var horoscopeLoading by mutableStateOf(false)
        private set
    /** A server error code, such as "no_connection". */
    var horoscopeError by mutableStateOf<String?>(null)
        private set
    private var horoscopeJob: Job? = null
    /** What the shown (or loading) horoscope is for, so the same request isn't sent twice. */
    private var asked: Triple<Sign, String?, String>? = null

    /** Loads [sign]'s horoscope for [date] ("YYYY-MM-DD", null for today) in [locale]. */
    fun loadHoroscope(api: PalmApi, sign: Sign, date: String?, locale: String, force: Boolean = false) {
        val key = Triple(sign, date, locale)
        if (!force && key == asked && (horoscope != null || horoscopeLoading)) return
        asked = key
        horoscopeJob?.cancel()
        horoscopeError = null
        horoscopeLoading = true
        horoscopeJob = viewModelScope.launch {
            try {
                horoscope = api.horoscope(sign, locale, date)
            } catch (e: ApiException) {
                horoscopeError = e.code
            } catch (e: IOException) {
                Log.w("PalmVision", "Network error", e)
                horoscopeError = "no_connection"
            }
            horoscopeLoading = false
        }
    }

    // Birth chart.

    var chartDate by mutableStateOf<LocalDate?>(null)
    var chartTime by mutableStateOf<LocalTime?>(null)
    var chart by mutableStateOf<BirthChart?>(null)
        private set
    var chartBusy by mutableStateOf(false)
        private set
    var chartError by mutableStateOf<String?>(null)
        private set
    private var chartJob: Job? = null

    /** The details were changed after the chart on screen was worked out. */
    val chartStale get() = chart?.let { it.date != chartDate.toString() || it.time != chartTime?.toString() } ?: false

    fun makeChart(api: PalmApi) {
        val date = chartDate ?: return
        chartJob?.cancel()
        chartError = null
        chartBusy = true
        chartJob = viewModelScope.launch {
            try {
                // LocalTime.toString() is "HH:mm" when there are no seconds, as the website sends it.
                chart = api.birthChart(date.toString(), chartTime?.withSecond(0)?.withNano(0)?.toString())
            } catch (e: ApiException) {
                chartError = e.code
            } catch (e: IOException) {
                Log.w("PalmVision", "Network error", e)
                chartError = "no_connection"
            }
            chartBusy = false
        }
    }
}
