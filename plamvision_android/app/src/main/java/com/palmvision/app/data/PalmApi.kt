package com.palmvision.app.data

import android.graphics.Bitmap
import com.palmvision.app.vision.PalmCrop
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InterruptedIOException
import java.net.SocketTimeoutException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.math.max
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import okhttp3.Call
import okhttp3.Callback
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONException
import org.json.JSONObject

/** The server answered with an error code, such as "too_blurry". */
class ApiException(val code: String) : Exception(code)

/**
 * What the server's AI saw on a palm crop: which side of the hand, and (on a palm) where the lines run.
 * [lines] and [confidence] are null unless it answered for a palm. [reachable] is false if the server couldn't be reached.
 */
class LineGuides(
    val side: Facing,
    val lines: Map<LineKey, List<Pt>?>? = null,
    val confidence: Map<LineKey, Confidence>? = null,
    val reachable: Boolean = true,
)

/** Who the two people are to each other, as the website's RELATIONS. */
enum class Relation(val apiName: String) { LOVE("love"), CRUSH("crush"), FRIENDS("friends"), FAMILY("family"), WORK("work") }

/** One person to compare: a birth date ("YYYY-MM-DD") or a checked palm photo. */
class CompatPerson(val name: String?, val birth: String?, val photo: PalmPhoto?)

class CompatSide(val name: String?, val sun: Sign?, val handShape: Element?)

/** The compatibility answer: total score, its three parts (outlook, emotion, chemistry), summary and full reading. */
class CompatResult(
    val relation: Relation,
    val total: Int,
    val parts: List<Int>,
    val headline: String,
    val summary: String,
    val a: CompatSide,
    val b: CompatSide,
    val reading: Reading,
)

/** Talks to the PalmVision website's API routes. */
class PalmApi(private val server: () -> String) {

    private val client = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .readTimeout(310, TimeUnit.SECONDS) // writing the reading may take up to 5 minutes
        .build()
    private val quickClient = client.newBuilder().callTimeout(45, TimeUnit.SECONDS).build()
    private val testClient = client.newBuilder().callTimeout(15, TimeUnit.SECONDS).build()

    /** Checks that a PalmVision server answers at [address]. */
    suspend fun test(address: String): Boolean = try {
        val (_, body) = send(testClient, Request.Builder().url("$address/api/places?q=x").build())
        JSONObject(body.decodeToString()).optBoolean("ok")
    } catch (e: IOException) {
        false
    } catch (e: JSONException) {
        false
    }

    /** Asks the AI which side of the hand this is and where the lines run on the crop. */
    suspend fun lineGuides(crop: PalmCrop, enhanced: Bitmap, landmarks: List<Pt>): LineGuides = try {
        val anchors = JSONObject()
        for ((name, i) in ANCHORS) {
            val p = crop.toCrop(landmarks[i])
            anchors.put(name, JSONObject().put("x", p.x * crop.bitmap.width).put("y", p.y * crop.bitmap.height))
        }
        val data = JSONObject().put("width", crop.bitmap.width).put("height", crop.bitmap.height).put("anchors", anchors)
        val form = multipart(data).image("photo", crop.bitmap).image("photoEnhanced", enhanced)
        parseGuides(postForm(quickClient, "/api/palm/lines", form))
    } catch (e: IOException) {
        // A slow AI isn't a missing server: like the website, go on without its guidance.
        if (ranOutOfTime(e)) LineGuides(Facing.UNCHECKED) else LineGuides(Facing.UNCLEAR, reachable = false)
    } catch (e: ApiException) {
        LineGuides(Facing.UNCLEAR)
    } catch (e: JSONException) {
        LineGuides(Facing.UNCLEAR)
    }

    suspend fun readPalm(photo: PalmPhoto, hand: Hand, focus: Focus, locale: String): Reading {
        val data = JSONObject()
            .put("locale", locale)
            .put("hand", hand.apiName)
            .put("focus", focus.apiName)
            .put("birth", JSONObject.NULL)
            .put("lines", photo.trace?.let(::linesPayload) ?: JSONObject.NULL)
        val form = multipart(data).image("photo", photo.bitmap)
        photo.trace?.let { form.image("photoCrop", it.crop).image("photoEnhanced", it.enhanced) }
        val json = postForm(client, "/api/palm", form)
        return try {
            val insights = json.getJSONObject("insights")
            val visible = json.getJSONObject("visible")
            Reading(
                type = json.getString("type"),
                locale = locale,
                insights = LineKey.entries.filter { insights.has(it.apiName) }.associateWith { insights.getString(it.apiName) },
                visible = LineKey.entries.associateWith { visible.optBoolean(it.apiName, true) },
                raw = json.getJSONObject("reading"),
            )
        } catch (e: JSONException) {
            throw ApiException("generic")
        }
    }

    /** Compares two people by birth dates (as "YYYY-MM-DD") or by two checked palm photos. */
    suspend fun compatibility(relation: Relation, a: CompatPerson, b: CompatPerson, locale: String): CompatResult {
        val palms = a.photo != null && b.photo != null
        fun person(p: CompatPerson) = JSONObject().apply {
            p.name?.trim()?.takeIf { it.isNotEmpty() }?.let { put("name", it) }
            if (palms) {
                put("lines", p.photo!!.trace?.let(::linesPayload) ?: JSONObject.NULL)
            } else {
                // Like the website's quick form: date only, so the server uses noon in Phnom Penh.
                put(
                    "birth",
                    JSONObject().put("birthDate", p.birth).put("birthTime", JSONObject.NULL).put("timeUnknown", true)
                        .put("placeId", "kh:phnom-penh").put("placeLabel", JSONObject.NULL),
                )
            }
        }
        val data = JSONObject()
            .put("locale", locale)
            .put("mode", if (palms) "palms" else "dates")
            .put("relation", relation.apiName)
            .put("a", person(a))
            .put("b", person(b))
        val json = if (palms) {
            val form = multipart(data)
            for ((name, p) in listOf("photoA" to a.photo!!, "photoB" to b.photo!!)) {
                form.image(name, p.bitmap)
                p.trace?.let { form.image("${name}Crop", it.crop).image("${name}Enhanced", it.enhanced) }
            }
            postForm(client, "/api/compatibility", form)
        } else {
            val request = Request.Builder()
                .url(server() + "/api/compatibility")
                .post(data.toString().toRequestBody("application/json".toMediaType()))
                .build()
            parse(send(client, request).second)
        }
        return try {
            val score = json.getJSONObject("score")
            val parts = score.getJSONObject("parts")
            val summary = json.getJSONObject("summary")
            fun side(o: JSONObject) = CompatSide(
                name = o.optString("name").takeIf { it.isNotEmpty() && !o.isNull("name") },
                sun = Sign.of(o.optString("sun")),
                handShape = Element.entries.firstOrNull { it.name.lowercase() == o.optString("handShape") },
            )
            CompatResult(
                relation = Relation.entries.firstOrNull { it.apiName == json.optString("relation") } ?: relation,
                total = score.getDouble("total").roundToInt(),
                parts = listOf("outlook", "emotion", "chemistry").map { parts.optDouble(it, 0.0).roundToInt() },
                headline = summary.getString("headline"),
                summary = summary.getString("summary"),
                a = side(json.getJSONObject("a")),
                b = side(json.getJSONObject("b")),
                reading = Reading(json.optString("type", "COMPATIBILITY"), locale, emptyMap(), emptyMap(), json.getJSONObject("reading")),
            )
        } catch (e: JSONException) {
            throw ApiException("generic")
        }
    }

    /** One sign's daily horoscope and that day's sky. [date] is "YYYY-MM-DD", or null for today. */
    suspend fun horoscope(sign: Sign, locale: String, date: String?): DailyHoroscope {
        val url = (server() + "/api/horoscope").toHttpUrlOrNull()?.newBuilder()
            ?.addQueryParameter("sign", sign.key)
            ?.addQueryParameter("locale", locale)
            ?.apply { if (date != null) addQueryParameter("date", date) }
            ?.build() ?: throw ApiException("generic")
        val json = parse(send(client, Request.Builder().url(url).build()).second)
        return try {
            DailyHoroscope.parse(json)
        } catch (e: JSONException) {
            throw ApiException("generic")
        }
    }

    /** The birth chart for a date ("YYYY-MM-DD") and optional time ("HH:MM"), born in Phnom Penh. */
    suspend fun birthChart(date: String, time: String?): BirthChart {
        val birth = JSONObject()
            .put("birthDate", date)
            .put("birthTime", time ?: JSONObject.NULL)
            .put("timeUnknown", time == null)
            .put("placeId", "kh:phnom-penh")
            .put("placeLabel", JSONObject.NULL)
        val request = Request.Builder()
            .url(server() + "/api/birth-chart/basic")
            .post(JSONObject().put("birth", birth).toString().toRequestBody("application/json".toMediaType()))
            .build()
        val json = parse(send(quickClient, request).second)
        return try {
            BirthChart.parse(json, date, time)
        } catch (e: JSONException) {
            throw ApiException("generic")
        }
    }

    suspend fun pdf(reading: Reading): ByteArray {
        val json = JSONObject().put("locale", reading.locale).put("type", reading.type).put("reading", reading.raw)
        val request = Request.Builder()
            .url(server() + "/api/report-pdf")
            .post(json.toString().toRequestBody("application/json".toMediaType()))
            .build()
        val (ok, body) = send(client, request)
        if (!ok) parse(body)
        return body
    }

    private fun multipart(data: JSONObject) =
        MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("data", data.toString())

    private suspend fun MultipartBody.Builder.image(name: String, bitmap: Bitmap): MultipartBody.Builder {
        val jpeg = withContext(Dispatchers.Default) {
            ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it) }.toByteArray()
        }
        return addFormDataPart(name, "$name.jpg", jpeg.toRequestBody("image/jpeg".toMediaType()))
    }

    private suspend fun postForm(client: OkHttpClient, path: String, form: MultipartBody.Builder): JSONObject =
        parse(send(client, Request.Builder().url(server() + path).post(form.build()).build()).second)

    /** Every route answers { ok: true, ... } or { ok: false, error: "code" }. */
    private fun parse(body: ByteArray): JSONObject {
        val json = try {
            JSONObject(body.decodeToString())
        } catch (e: JSONException) {
            throw ApiException("generic")
        }
        if (!json.optBoolean("ok")) throw ApiException(json.optString("error", "generic"))
        return json
    }

    /** Sends a request; leaving the screen cancels it. Returns whether it succeeded, and the body. */
    private suspend fun send(client: OkHttpClient, request: Request): Pair<Boolean, ByteArray> =
        suspendCancellableCoroutine { cont ->
            val call = client.newCall(request)
            cont.invokeOnCancellation { call.cancel() }
            call.enqueue(object : Callback {
                override fun onFailure(call: Call, e: IOException) {
                    if (cont.isActive) cont.resumeWithException(e)
                }

                override fun onResponse(call: Call, response: Response) {
                    try {
                        val result = response.use { it.isSuccessful to it.body!!.bytes() }
                        if (cont.isActive) cont.resume(result)
                    } catch (e: IOException) {
                        if (cont.isActive) cont.resumeWithException(e)
                    }
                }
            })
        }

    companion object {
        /** Hand landmarks that help the AI find its way around the crop. */
        private val ANCHORS = mapOf(
            "wrist" to 0, "thumbBase" to 1, "thumbKnuckle" to 2, "indexKnuckle" to 5,
            "middleKnuckle" to 9, "ringKnuckle" to 13, "pinkyKnuckle" to 17,
        )

        /**
         * Whether the server was reached but took longer than the whole call may last.
         * Failing to connect in time is a [SocketTimeoutException] instead.
         */
        fun ranOutOfTime(e: IOException) = e is InterruptedIOException && e !is SocketTimeoutException

        /** Cleans up a typed address ("192.168.1.5:3000/" → "http://192.168.1.5:3000"). Null if it isn't one. */
        fun normalizeServer(input: String): String? {
            val text = input.trim()
            if (text.isEmpty()) return null
            val url = (if ("://" in text) text else "http://$text").toHttpUrlOrNull() ?: return null
            return url.newBuilder().encodedPath("/").query(null).fragment(null).build().toString().trimEnd('/')
        }

        private fun parseGuides(json: JSONObject): LineGuides {
            // Older servers don't say which side they saw: treat an answer with lines as a palm.
            val side = Facing.entries.firstOrNull { it.apiName == json.optString("side") }
                ?: if (json.optJSONObject("lines") != null) Facing.PALM else Facing.UNCHECKED
            if (side != Facing.PALM) return LineGuides(side)
            val lines = json.optJSONObject("lines") ?: return LineGuides(side)
            val confidence = json.optJSONObject("confidence") ?: return LineGuides(side)
            return LineGuides(
                side = side,
                lines = LineKey.entries.associateWith { key ->
                    lines.optJSONArray(key.apiName)?.objects()
                        ?.map { Pt(it.getDouble("x").toFloat(), it.getDouble("y").toFloat()) }
                },
                confidence = LineKey.entries.associateWith { key ->
                    Confidence.entries.firstOrNull { it.apiName == confidence.optString(key.apiName) } ?: Confidence.UNCERTAIN
                },
            )
        }

        /** The traced lines as the server expects them: about 8 points per line (12 at most). */
        fun linesPayload(trace: PalmTrace): JSONObject {
            val out = JSONObject()
            for (key in LineKey.entries) {
                val points = trace.cropLines[key].orEmpty()
                val step = max(1, (points.size + 7) / 8)
                val array = org.json.JSONArray()
                points.forEachIndexed { i, p ->
                    if (i % step == 0 || i == points.lastIndex) {
                        array.put(JSONObject().put("x", round3(p.x)).put("y", round3(p.y)))
                    }
                }
                out.put(key.apiName, JSONObject().put("status", trace.confidence.getValue(key).apiName).put("points", array))
            }
            return out
        }

        private fun round3(v: Float) = (v * 1000).roundToInt() / 1000.0
    }
}
