package com.palmvision.app.data

/**
 * Zodiac reference data, the same as the website's src/lib/zodiac.ts.
 * Names and lessons come from [Content].
 */
enum class Sign(val element: Element, val start: Pair<Int, Int>, val end: Pair<Int, Int>) {
    ARIES(Element.FIRE, 3 to 21, 4 to 19),
    TAURUS(Element.EARTH, 4 to 20, 5 to 20),
    GEMINI(Element.AIR, 5 to 21, 6 to 20),
    CANCER(Element.WATER, 6 to 21, 7 to 22),
    LEO(Element.FIRE, 7 to 23, 8 to 22),
    VIRGO(Element.EARTH, 8 to 23, 9 to 22),
    LIBRA(Element.AIR, 9 to 23, 10 to 22),
    SCORPIO(Element.WATER, 10 to 23, 11 to 21),
    SAGITTARIUS(Element.FIRE, 11 to 22, 12 to 21),
    CAPRICORN(Element.EARTH, 12 to 22, 1 to 19),
    AQUARIUS(Element.AIR, 1 to 20, 2 to 18),
    PISCES(Element.WATER, 2 to 19, 3 to 20);

    val key: String get() = name.lowercase()

    /** Opposite sign across the wheel, and the neighbours. */
    val opposite get() = shift(6)
    val prev get() = shift(11)
    val next get() = shift(1)
    private fun shift(n: Int) = entries[(ordinal + n) % 12]

    val modality get() = Modality.entries[ordinal % 3]
    val polarity get() = if (ordinal % 2 == 0) Polarity.YANG else Polarity.YIN
    val ruler get() = PROFILE.getValue(this).first
    val matches get() = PROFILE.getValue(this).second

    /** Weekday traditionally tied to the ruling planet: 0 = Sunday … 6 = Saturday, as the website. */
    val luckyDay get() = RULER_DAY.getValue(ruler)

    companion object {
        fun of(key: String?) = entries.firstOrNull { it.key == key }

        /** Sun sign from a birth day and month (1-based); the year doesn't matter. */
        fun fromDayMonth(day: Int, month: Int): Sign {
            val value = month * 100 + day
            for (sign in entries) {
                val s = sign.start.first * 100 + sign.start.second
                val e = sign.end.first * 100 + sign.end.second
                if (if (s <= e) value in s..e else value >= s || value <= e) return sign
            }
            return CAPRICORN
        }

        /** For a birth date on the first or last day of a sign, the neighbouring sign it may really belong to. */
        fun cuspNeighbour(day: Int, month: Int): Sign? {
            val sign = fromDayMonth(day, month)
            return when (month to day) {
                sign.start -> sign.prev
                sign.end -> sign.next
                else -> null
            }
        }

        /** Days in a month, allowing 29 February (birthdays only, no year). */
        fun daysInMonth(month: Int) = intArrayOf(31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31).getOrElse(month - 1) { 31 }
    }
}

enum class Element { FIRE, EARTH, AIR, WATER }
enum class Modality { CARDINAL, FIXED, MUTABLE }
enum class Polarity { YANG, YIN }
enum class Planet { SUN, MOON, MERCURY, VENUS, MARS, JUPITER, SATURN, URANUS, NEPTUNE, PLUTO }

private val PROFILE = mapOf(
    Sign.ARIES to (Planet.MARS to listOf(Sign.LEO, Sign.SAGITTARIUS, Sign.GEMINI)),
    Sign.TAURUS to (Planet.VENUS to listOf(Sign.VIRGO, Sign.CAPRICORN, Sign.CANCER)),
    Sign.GEMINI to (Planet.MERCURY to listOf(Sign.LIBRA, Sign.AQUARIUS, Sign.ARIES)),
    Sign.CANCER to (Planet.MOON to listOf(Sign.SCORPIO, Sign.PISCES, Sign.TAURUS)),
    Sign.LEO to (Planet.SUN to listOf(Sign.ARIES, Sign.SAGITTARIUS, Sign.LIBRA)),
    Sign.VIRGO to (Planet.MERCURY to listOf(Sign.TAURUS, Sign.CAPRICORN, Sign.CANCER)),
    Sign.LIBRA to (Planet.VENUS to listOf(Sign.GEMINI, Sign.AQUARIUS, Sign.LEO)),
    Sign.SCORPIO to (Planet.PLUTO to listOf(Sign.CANCER, Sign.PISCES, Sign.CAPRICORN)),
    Sign.SAGITTARIUS to (Planet.JUPITER to listOf(Sign.ARIES, Sign.LEO, Sign.AQUARIUS)),
    Sign.CAPRICORN to (Planet.SATURN to listOf(Sign.TAURUS, Sign.VIRGO, Sign.SCORPIO)),
    Sign.AQUARIUS to (Planet.URANUS to listOf(Sign.GEMINI, Sign.LIBRA, Sign.SAGITTARIUS)),
    Sign.PISCES to (Planet.NEPTUNE to listOf(Sign.CANCER, Sign.SCORPIO, Sign.TAURUS)),
)

private val RULER_DAY = mapOf(
    Planet.SUN to 0, Planet.MOON to 1, Planet.MARS to 2, Planet.MERCURY to 3, Planet.JUPITER to 4,
    Planet.VENUS to 5, Planet.SATURN to 6, Planet.URANUS to 6, Planet.NEPTUNE to 4, Planet.PLUTO to 2,
)

/** Fire feeds on air, earth holds water. */
val Element.supports get() = when (this) {
    Element.FIRE -> Element.AIR
    Element.AIR -> Element.FIRE
    Element.EARTH -> Element.WATER
    Element.WATER -> Element.EARTH
}

/** A quiz question: options in a stable shuffled order and the index of the right one. */
class QuizQuestion(val question: String, val options: List<String>, val answer: Int)

/** The website's quizQuestion: the right answer and two wrong ones from [pool], in a stable order. */
fun quizQuestion(question: String, correct: String, pool: List<String>, seed: Int): QuizQuestion {
    val wrong = pool.filter { it != correct }.distinct()
    val picks = listOf(wrong[seed % wrong.size], wrong[(seed + 3) % wrong.size]).distinct()
    val options = listOf(correct) + picks
    val shift = seed % options.size
    val rotated = options.drop(shift) + options.take(shift)
    return QuizQuestion(question, rotated, rotated.indexOf(correct))
}
