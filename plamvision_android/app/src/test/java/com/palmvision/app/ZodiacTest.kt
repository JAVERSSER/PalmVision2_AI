package com.palmvision.app

import com.palmvision.app.data.Element
import com.palmvision.app.data.Modality
import com.palmvision.app.data.Planet
import com.palmvision.app.data.Polarity
import com.palmvision.app.data.Sign
import com.palmvision.app.data.quizQuestion
import com.palmvision.app.ui.tierIndex
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The zodiac rules must match the website's src/lib/zodiac.ts. */
class ZodiacTest {
    @Test
    fun findsTheSunSign() {
        assertEquals(Sign.ARIES, Sign.fromDayMonth(21, 3))
        assertEquals(Sign.PISCES, Sign.fromDayMonth(20, 3))
        assertEquals(Sign.CAPRICORN, Sign.fromDayMonth(31, 12))
        assertEquals(Sign.CAPRICORN, Sign.fromDayMonth(1, 1))
        assertEquals(Sign.AQUARIUS, Sign.fromDayMonth(20, 1))
        assertEquals(Sign.PISCES, Sign.fromDayMonth(29, 2))
        // Every day of the year has exactly one sign.
        for (month in 1..12) for (day in 1..Sign.daysInMonth(month)) Sign.fromDayMonth(day, month)
    }

    @Test
    fun notesBirthdaysOnTheEdge() {
        assertEquals(Sign.PISCES, Sign.cuspNeighbour(21, 3))
        assertEquals(Sign.TAURUS, Sign.cuspNeighbour(19, 4))
        assertEquals(Sign.SAGITTARIUS, Sign.cuspNeighbour(22, 12))
        assertNull(Sign.cuspNeighbour(1, 4))
    }

    @Test
    fun profilesMatchTheWebsite() {
        assertEquals(Modality.CARDINAL, Sign.ARIES.modality)
        assertEquals(Modality.FIXED, Sign.TAURUS.modality)
        assertEquals(Modality.MUTABLE, Sign.PISCES.modality)
        assertEquals(Polarity.YANG, Sign.ARIES.polarity)
        assertEquals(Polarity.YIN, Sign.TAURUS.polarity)
        assertEquals(Planet.PLUTO, Sign.SCORPIO.ruler)
        assertEquals(0, Sign.LEO.luckyDay)
        assertEquals(Sign.LIBRA, Sign.ARIES.opposite)
        assertEquals(Sign.PISCES, Sign.ARIES.prev)
        assertEquals(Element.WATER, Sign.CANCER.element)
    }

    @Test
    fun quizQuestionIsStableLikeTheWebsite() {
        val pool = listOf("Fire", "Earth", "Air", "Water")
        // wrong = [Earth, Air, Water]; picks = [Earth, Earth] -> [Earth]; options = [Fire, Earth]; no shift.
        val q = quizQuestion("?", "Fire", pool, 0)
        assertEquals(listOf("Fire", "Earth"), q.options)
        assertEquals(0, q.answer)
        // seed 1: picks = [Air, Air] -> [Air]; options = [Fire, Air], shifted by 1.
        val r = quizQuestion("?", "Fire", pool, 1)
        assertEquals(listOf("Air", "Fire"), r.options)
        assertEquals(1, r.answer)
        val names = Sign.entries.map { it.name }
        val s = quizQuestion("?", "LIBRA", names.filter { it != "ARIES" }, 4)
        assertEquals(3, s.options.size)
        assertEquals("LIBRA", s.options[s.answer])
    }

    @Test
    fun tiersFollowTheScore() {
        assertEquals(0, tierIndex(85))
        assertEquals(1, tierIndex(84))
        assertEquals(1, tierIndex(72))
        assertEquals(2, tierIndex(60))
        assertEquals(3, tierIndex(59))
    }
}
