package com.palmvision.app

import com.palmvision.app.data.Hand
import com.palmvision.app.data.LineKey
import com.palmvision.app.data.PalmApi
import com.palmvision.app.data.Pt
import com.palmvision.app.vision.GrayImage
import com.palmvision.app.vision.HandChecks
import com.palmvision.app.vision.Hint
import com.palmvision.app.vision.LineTracer
import com.palmvision.app.vision.PalmFrame
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PalmTest {
    /** An open left hand, fingers up, thumb on the left. */
    private val left = listOf(
        Pt(.5f, .9f), Pt(.38f, .82f), Pt(.28f, .74f), Pt(.2f, .66f), Pt(.14f, .6f),
        Pt(.36f, .5f), Pt(.34f, .36f), Pt(.33f, .28f), Pt(.32f, .2f),
        Pt(.47f, .48f), Pt(.47f, .33f), Pt(.47f, .23f), Pt(.47f, .14f),
        Pt(.58f, .5f), Pt(.6f, .36f), Pt(.61f, .27f), Pt(.62f, .19f),
        Pt(.68f, .55f), Pt(.72f, .45f), Pt(.74f, .38f), Pt(.76f, .31f),
    )
    private val right = left.map { Pt(1 - it.x, it.y) }

    @Test fun acceptsTheChosenHandOnly() {
        assertNull(HandChecks.problem(left, Hand.LEFT))
        assertNull(HandChecks.problem(right, Hand.RIGHT))
        assertEquals(Hint.WRONG_HAND, HandChecks.problem(left, Hand.RIGHT))
        assertEquals(Hint.NO_HAND, HandChecks.problem(null, Hand.LEFT))
    }

    @Test fun spotsBadPositions() {
        assertEquals(Hint.WHOLE_HAND, HandChecks.problem(left.map { Pt(it.x, it.y + .2f) }, Hand.LEFT))
        assertEquals(Hint.MOVE_CLOSER, HandChecks.problem(left.map { Pt(.4f + it.x * .2f, .4f + it.y * .2f) }, Hand.LEFT))
        val fist = left.mapIndexed { i, p -> if (i in listOf(8, 12, 16, 20)) left[i - 3] else p }
        assertEquals(Hint.OPEN_HAND, HandChecks.problem(fist, Hand.LEFT))
    }

    @Test fun tellsLeftFromRightPalm() {
        assertEquals(Hand.LEFT, HandChecks.sideOf(left))
        assertEquals(Hand.RIGHT, HandChecks.sideOf(right))
    }

    @Test fun autoModeAcceptsEitherHand() {
        // No hand picked: either palm passes, the side check is skipped.
        assertNull(HandChecks.problem(left, null))
        assertNull(HandChecks.problem(right, null))
        val c = HandChecks.checks(left, Hand.RIGHT)
        assertTrue(c.inFrame && c.sizeOk && c.open)
        assertEquals(false, c.palmFacing)
    }

    @Test fun measuresHowFarTheHandLeans() {
        // Wrist at (.5, .9), middle knuckle at (.47, .48): almost upright.
        assertTrue(HandChecks.rotation(left) < 5f)
        // The same hand turned a quarter turn (fingers pointing right).
        val sideways = left.map { Pt(1 - it.y, it.x) }
        assertEquals(90f, HandChecks.rotation(sideways), 5f)
    }

    @Test fun cropGeometryRoundTripsAndIsUpright() {
        // Hand turned sideways: the crop must still put the wrist below the fingers.
        val sideways = left.map { Pt(it.y, 1 - it.x) }
        val frame = PalmFrame.of(sideways, 1200, 1600)!!
        for (p in sideways) {
            val back = frame.toPhoto(frame.toCrop(p))
            assertEquals(p.x, back.x, 1e-3f)
            assertEquals(p.y, back.y, 1e-3f)
        }
        assertTrue(frame.toCrop(sideways[0]).y > frame.toCrop(sideways[9]).y)
    }

    @Test fun lineSnapsOntoADarkCrease() {
        val size = LineTracer.ANALYSIS_WIDTH
        // Light skin with one dark groove at y = 60%, 8 pixels below where the AI guessed.
        val groove = (size * .6f).toInt()
        val image = GrayImage(FloatArray(size * size) { if (abs(it / size - groove) <= 1) 80f else 190f }, size, size)
        // Corridor is 3.5% of the palm's width, so keep the guess within it.
        val guessY = (groove - 4f) / size
        val guess = listOf(Pt(.42f, guessY), Pt(.5f, guessY), Pt(.6f, guessY))
        val lines = LineTracer.trace(image, left, mapOf(LineKey.HEAD to guess, LineKey.FATE to null))!!
        val middle = lines.getValue(LineKey.HEAD)[22]
        assertEquals(groove.toFloat() / size, middle.y, 2.5f / size)
        assertTrue(lines.getValue(LineKey.FATE).isEmpty())
        assertEquals(44, lines.getValue(LineKey.HEART).size)
    }

    @Test fun cleansUpServerAddresses() {
        assertEquals("http://192.168.1.5:3000", PalmApi.normalizeServer(" 192.168.1.5:3000/ "))
        assertEquals("https://palm.example", PalmApi.normalizeServer("https://palm.example/en"))
        assertNull(PalmApi.normalizeServer("http://"))
        assertNull(PalmApi.normalizeServer(""))
    }
}
