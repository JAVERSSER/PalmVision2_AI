package com.palmvision.app.data

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import org.json.JSONArray
import org.json.JSONObject

/**
 * The website's zodiac lessons and texts for one language, read from assets/content/{locale}.json.
 * Those files are made by the website's `npm run android:content`, so the app says exactly what the website says.
 */
class Content(root: JSONObject, val locale: String) {
    private val text = root.getJSONObject("text")
    private val book = root.getJSONObject("lessons")
    private val language = Locale.forLanguageTag(locale)

    /** A text by its dotted path, such as "lessons.facts.symbol" or "compat.rel.love.tiers.0", with {name} filled in. */
    fun t(path: String, vararg values: Pair<String, Any>): String {
        var out = find(path) as? String ?: path
        for ((name, value) in values) out = out.replace("{$name}", value.toString())
        return out
    }

    fun list(path: String): List<String> = (find(path) as? JSONArray)?.strings().orEmpty()

    private fun find(path: String): Any? {
        var node: Any? = text
        for (part in path.split('.')) {
            node = when (node) {
                is JSONObject -> node.opt(part)
                is JSONArray -> part.toIntOrNull()?.let(node::opt)
                else -> return null
            }
        }
        return node
    }

    fun name(sign: Sign) = t("zodiac.${sign.key}")
    fun name(element: Element) = t("elements.${element.name.lowercase()}")
    fun name(planet: Planet) = t("planets.${planet.name.lowercase()}")
    fun name(modality: Modality) = t("signPage.modalities.${modality.name.lowercase()}")
    fun name(polarity: Polarity) = t("signPage.polarities.${polarity.name.lowercase()}")

    fun lesson(sign: Sign) = Lesson(book.getJSONObject("signs").getJSONObject(sign.key))

    /** The "basics" lessons: the zodiac, your Sun sign, the elements, qualities and planets. */
    val basics: JSONObject get() = book.getJSONObject("basics")

    /** "21 Mar – 19 Apr" in this language. */
    fun dates(sign: Sign): String {
        // "Mar 21" in English, as the website's Intl format; ICU picks the order for each language.
        val format = android.icu.text.DateFormat.getInstanceForSkeleton("MMMd", language).apply {
            timeZone = android.icu.util.TimeZone.getTimeZone("UTC")
        }
        fun day(md: Pair<Int, Int>) = format.format(calendar(md.first, md.second).time)
        return t("dates", "start" to day(sign.start), "end" to day(sign.end))
    }

    /** Long month name, 1-based. */
    fun month(month: Int): String =
        SimpleDateFormat("LLLL", language).apply { timeZone = UTC }.format(calendar(month, 1).time)

    /** Weekday name, 0 = Sunday. */
    fun weekday(day: Int): String =
        SimpleDateFormat("EEEE", language).apply { timeZone = UTC }.format(calendar(1, 1 + day, 2023).time)

    private fun calendar(month: Int, day: Int, year: Int = 2024) = Calendar.getInstance(UTC).apply {
        clear()
        set(year, month - 1, day)
    }

    companion object {
        private val UTC = TimeZone.getTimeZone("UTC")
        private val cache = HashMap<String, Content>()

        /** The content for "en" or "km", read once. */
        fun of(context: Context, locale: String): Content = synchronized(cache) {
            cache.getOrPut(locale) {
                val json = context.assets.open("content/$locale.json").bufferedReader().use { it.readText() }
                Content(JSONObject(json), locale)
            }
        }
    }
}

/** One sign's lesson. */
class Lesson(json: JSONObject) {
    val symbol: String = json.getString("symbol")
    val motto: String = json.getString("motto")
    val summary: String = json.getString("summary")
    val overview = json.getJSONArray("overview").strings()
    val strengths = json.getJSONArray("strengths").strings()
    val challenges = json.getJSONArray("challenges").strings()
    val love: String = json.getString("love")
    val work: String = json.getString("work")
    val careers = json.getJSONArray("careers").strings()
    val friends: String = json.getString("friends")
    val lesson: String = json.getString("lesson")
    val tips = json.getJSONArray("tips").strings()
    val myth: String = json.getString("myth")
    val body: String = json.getString("body")
    val colors: String = json.getString("colors")
    val stone: String = json.getString("stone")
}
