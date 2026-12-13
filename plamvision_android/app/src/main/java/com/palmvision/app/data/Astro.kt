package com.palmvision.app.data

import org.json.JSONObject

/** One sign's horoscope for a day (the website's HoroscopeContent), or null while it isn't written yet. */
class Horoscope(
    val general: String,
    val love: String,
    val work: String,
    val mood: String,
    val luckyNumber: Int,
    /** Love, career, health and money, 1 to 5. */
    val ratings: List<Int>,
    val luckyColor: String,
    val luckyHex: Long,
    val luckyTime: String,
    val compatible: Sign?,
    val dos: List<String>,
    val donts: List<String>,
)

enum class MoonPhase(val apiName: String) {
    NEW("new"), WAXING_CRESCENT("waxingCrescent"), FIRST_QUARTER("firstQuarter"), WAXING_GIBBOUS("waxingGibbous"),
    FULL("full"), WANING_GIBBOUS("waningGibbous"), LAST_QUARTER("lastQuarter"), WANING_CRESCENT("waningCrescent"),
}

/** The day's sky worked out from the ephemeris (no AI): the website's DaySky. */
class DaySky(
    val moonSign: Sign,
    val phase: MoonPhase,
    val illumination: Int,
    /** Sun–Moon angle in degrees: 0 new, 180 full. */
    val elongation: Float,
    val retrogrades: List<Planet>,
    val ingress: Pair<Sign, String>?,
)

/** The answer of /api/horoscope: the day asked for, the days that may be asked for, the reading and the sky. */
class DailyHoroscope(
    val sign: Sign,
    val date: String,
    val today: String,
    val min: String,
    val max: String,
    val horoscope: Horoscope?,
    val sky: DaySky,
) {
    companion object {
        fun parse(json: JSONObject): DailyHoroscope {
            val s = json.getJSONObject("sky")
            val ingress = s.optJSONObject("moonIngress")
            val sky = DaySky(
                moonSign = Sign.of(s.getString("moonSign"))!!,
                phase = MoonPhase.entries.first { it.apiName == s.getString("phase") },
                illumination = s.getInt("illumination"),
                elongation = s.getDouble("elongation").toFloat(),
                retrogrades = s.getJSONArray("retrogrades").strings().mapNotNull { k -> Planet.entries.firstOrNull { it.name.lowercase() == k } },
                ingress = ingress?.let { Sign.of(it.getString("sign"))!! to it.getString("time") },
            )
            val h = json.optJSONObject("horoscope")
            val horoscope = h?.let {
                val r = it.getJSONObject("ratings")
                val color = it.getJSONObject("luckyColor")
                Horoscope(
                    general = it.getString("general"),
                    love = it.getString("love"),
                    work = it.getString("work"),
                    mood = it.getString("mood"),
                    luckyNumber = it.getInt("luckyNumber"),
                    ratings = listOf("love", "career", "health", "money").map { k -> r.getInt(k).coerceIn(1, 5) },
                    luckyColor = color.getString("name"),
                    luckyHex = color.getString("hex").removePrefix("#").toLongOrNull(16)?.let { v -> 0xFF000000 or v } ?: 0xFFE8B96A,
                    luckyTime = it.getString("luckyTime"),
                    compatible = Sign.of(it.optString("compatibleSign")),
                    dos = it.getJSONArray("dos").strings(),
                    donts = it.getJSONArray("donts").strings(),
                )
            }
            return DailyHoroscope(
                sign = Sign.of(json.getString("sign"))!!,
                date = json.getString("date"),
                today = json.getString("today"),
                min = json.getString("min"),
                max = json.getString("max"),
                horoscope = horoscope,
                sky = sky,
            )
        }
    }
}

class ChartPlanet(val planet: Planet, val lon: Float, val sign: Sign, val retrograde: Boolean, val house: Int?)

/** The Khmer lunar calendar date of a birth day, worked out by the server (the website's KhmerBirth). */
class KhmerBirth(
    val lunarDate: String,
    val animalIndex: Int,
    val sakName: String,
    val beYear: Int,
    val weekdayName: String,
    val day: Int,
    val moonPhaseName: String,
    val monthName: String,
)

/** A birth chart: big three, houses and planets (the website's PublicChart), plus the Khmer calendar. */
class BirthChart(
    val date: String,
    val time: String?,
    val sun: Sign,
    val moon: Sign,
    val rising: Sign?,
    val moonUncertain: Boolean,
    val ascendant: Float?,
    /** Placidus cusps with a birth time; null without one (solar houses). */
    val houseCusps: List<Float>?,
    val planets: List<ChartPlanet>,
    val khmer: KhmerBirth?,
) {
    /** The sign on each house, House 1 first. Without a birth time: solar houses, the Sun's sign is House 1. */
    val houseSigns: List<Sign> = houseCusps?.map { signOf(it) } ?: List(12) { Sign.entries[(sun.ordinal + it) % 12] }

    fun houseOf(p: ChartPlanet) = p.house ?: ((p.sign.ordinal - sun.ordinal + 12) % 12 + 1)

    companion object {
        fun signOf(lon: Float) = Sign.entries[(((lon % 360) + 360) % 360 / 30).toInt() % 12]

        /** "12°05′" within the sign, as the website's formatDegree. */
        fun degree(lon: Float): String {
            val within = (((lon % 360) + 360) % 360) % 30
            val deg = within.toInt()
            val min = ((within - deg) * 60).toInt()
            return "$deg°${min.toString().padStart(2, '0')}′"
        }

        fun parse(json: JSONObject, date: String, time: String?): BirthChart {
            val c = json.getJSONObject("chart")
            val k = json.optJSONObject("khmer")
            return BirthChart(
                date = date,
                time = time,
                sun = Sign.of(c.getString("sun"))!!,
                moon = Sign.of(c.getString("moon"))!!,
                rising = if (c.isNull("rising")) null else Sign.of(c.getString("rising")),
                moonUncertain = c.optBoolean("moonUncertain"),
                ascendant = if (c.isNull("ascendant")) null else c.getDouble("ascendant").toFloat(),
                houseCusps = c.optJSONArray("houseCusps")?.let { a -> List(a.length()) { a.getDouble(it).toFloat() } },
                planets = c.getJSONArray("planets").objects().mapNotNull { p ->
                    val planet = Planet.entries.firstOrNull { it.name.lowercase() == p.getString("key") } ?: return@mapNotNull null
                    ChartPlanet(
                        planet,
                        p.getDouble("lon").toFloat(),
                        Sign.of(p.getString("sign"))!!,
                        p.optBoolean("retrograde"),
                        if (p.isNull("house")) null else p.getInt("house"),
                    )
                },
                khmer = k?.let {
                    KhmerBirth(
                        it.getString("lunarDate"), it.getInt("animalIndex"), it.getString("sakName"), it.getInt("beYear"),
                        it.getString("weekdayName"), it.getInt("day"), it.getString("moonPhaseName"), it.getString("monthName"),
                    )
                },
            )
        }
    }
}
