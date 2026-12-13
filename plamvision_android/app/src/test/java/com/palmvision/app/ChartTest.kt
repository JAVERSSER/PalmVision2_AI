package com.palmvision.app

import com.palmvision.app.data.BirthChart
import com.palmvision.app.data.ChartPlanet
import com.palmvision.app.data.Planet
import com.palmvision.app.data.Sign
import org.junit.Assert.assertEquals
import org.junit.Test

/** Chart helpers must match the website's zodiac.ts and KhmerChart. */
class ChartTest {
    private fun chart(cusps: List<Float>?) = BirthChart(
        date = "2000-01-14", time = null, sun = Sign.CAPRICORN, moon = Sign.ARIES, rising = null, moonUncertain = false,
        ascendant = null, houseCusps = cusps,
        planets = listOf(ChartPlanet(Planet.MOON, 16.9f, Sign.ARIES, false, null)), khmer = null,
    )

    @Test
    fun formatsDegreesWithinTheSign() {
        assertEquals("23°10′", BirthChart.degree(293.1752f))
        assertEquals("0°00′", BirthChart.degree(0f))
        assertEquals("29°30′", BirthChart.degree(-0.5f))
    }

    @Test
    fun findsTheSignOfALongitude() {
        assertEquals(Sign.ARIES, BirthChart.signOf(0f))
        assertEquals(Sign.PISCES, BirthChart.signOf(359.9f))
        assertEquals(Sign.AQUARIUS, BirthChart.signOf(325.27f))
    }

    @Test
    fun usesSolarHousesWithoutABirthTime() {
        val c = chart(null)
        assertEquals(Sign.CAPRICORN, c.houseSigns[0])
        assertEquals(Sign.AQUARIUS, c.houseSigns[1])
        // Aries is the 4th sign after Capricorn: House 4.
        assertEquals(4, c.houseOf(c.planets[0]))
    }

    @Test
    fun usesCuspsWithABirthTime() {
        val c = chart(List(12) { (325.27f + it * 30) % 360 })
        assertEquals(Sign.AQUARIUS, c.houseSigns[0])
        assertEquals(Sign.PISCES, c.houseSigns[1])
    }
}
