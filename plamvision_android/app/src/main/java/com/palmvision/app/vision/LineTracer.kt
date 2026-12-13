package com.palmvision.app.vision

import com.palmvision.app.data.LineKey
import com.palmvision.app.data.PalmLines
import com.palmvision.app.data.Pt
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Traces the palm lines on a photo. Kotlin version of the website's palm-lines.ts:
 *
 *  1. Each line starts from a "prior" path: where the server's AI saw it, or
 *     else where that line usually runs.
 *  2. The photo becomes a crease map: how much darker each pixel is than its surroundings.
 *  3. Near each prior, a dynamic-programming search (Viterbi) picks the smoothest
 *     path through the darkest creases, so the line snaps onto the real one.
 */
object LineTracer {
    const val ANALYSIS_WIDTH = 480

    private class Prior(val corridor: Float, vararg val points: Pt)

    /**
     * Usual paths in palm coordinates. x: 0 at the index knuckle, 1 at the pinky knuckle.
     * y: 0 on the knuckles, 1 at the wrist. Works for both hands.
     */
    private val PRIORS = mapOf(
        LineKey.HEART to Prior(0.09f, Pt(1.08f, 0.26f), Pt(0.8f, 0.25f), Pt(0.52f, 0.22f), Pt(0.28f, 0.15f), Pt(0.12f, 0.05f)),
        LineKey.HEAD to Prior(0.09f, Pt(-0.12f, 0.3f), Pt(0.15f, 0.37f), Pt(0.45f, 0.45f), Pt(0.72f, 0.54f), Pt(0.88f, 0.62f)),
        LineKey.LIFE to Prior(0.08f, Pt(-0.1f, 0.32f), Pt(0.08f, 0.48f), Pt(0.17f, 0.66f), Pt(0.18f, 0.84f), Pt(0.14f, 0.98f)),
        LineKey.FATE to Prior(0.07f, Pt(0.46f, 0.96f), Pt(0.45f, 0.75f), Pt(0.42f, 0.52f), Pt(0.38f, 0.3f)),
    )

    private val OUTLINE = listOf(0, 1, 2, 5, 9, 13, 17) // landmarks around the palm
    private const val MASK_CORE = 1.08f
    private const val MASK_OUTER = 1.25f
    private const val MASK_OUTER_WEIGHT = 0.35f
    private const val STATIONS = 44 // points along each line
    private const val OFFSETS = 25 // candidate positions across the corridor at each point
    private const val MAX_JUMP = 2
    private const val SMOOTH_WEIGHT = 0.6f
    private const val PRIOR_WEIGHT = 0.35f
    private const val GUIDE_CORRIDOR = 0.035f // an AI path is already in place: only fine-tune it
    private const val GUIDE_WEIGHT = 0.6f

    /**
     * [image] is [ANALYSIS_WIDTH] wide and [landmarks] are positions on it. In [guides], null
     * for a line means the AI saw no such line, so none is drawn; a missing line is estimated.
     */
    fun trace(image: GrayImage, landmarks: List<Pt>, guides: Map<LineKey, List<Pt>?>?): PalmLines? {
        if (landmarks.size < 21) return null
        val w = image.width
        val h = image.height
        fun px(p: Pt) = Pt(p.x * w, p.y * h)

        val origin = px(landmarks[5])
        val pinky = px(landmarks[17])
        val wrist = px(landmarks[0])
        val u = Pt(pinky.x - origin.x, pinky.y - origin.y)
        val v = Pt(wrist.x - (origin.x + pinky.x) / 2, wrist.y - (origin.y + pinky.y) / 2)
        val palmWidth = hypot(u.x, u.y)
        if (palmWidth < 20) return null
        fun fromPalm(p: Pt) = Pt(origin.x + p.x * u.x + p.y * v.x, origin.y + p.x * u.y + p.y * v.y)

        val outline = OUTLINE.map { px(landmarks[it]) }
        val core = scalePolygon(outline, MASK_CORE)
        val crease = creaseMap(image, palmWidth, core, scalePolygon(outline, MASK_OUTER))

        // Scale by a high crease value inside the palm, so faint and deep palms compare.
        val samples = ArrayList<Float>()
        for (i in 0..24) for (j in 0..20) {
            val p = fromPalm(Pt(-0.1f + i * 0.05f, j * 0.05f))
            val x = p.x.roundToInt()
            val y = p.y.roundToInt()
            if (x in 0 until w && y in 0 until h && inside(core, p.x, p.y)) samples.add(crease[y * w + x])
        }
        samples.sort()
        val scale = samples.getOrNull((samples.size * 0.95f).toInt())?.takeIf { it > 0 } ?: 1f

        fun darkness(p: Pt): Float {
            if (p.x < 0 || p.y < 0 || p.x > w - 2 || p.y > h - 2) return 0f
            val x0 = floor(p.x).toInt()
            val y0 = floor(p.y).toInt()
            val fx = p.x - x0
            val fy = p.y - y0
            val i = y0 * w + x0
            val value = crease[i] * (1 - fx) * (1 - fy) + crease[i + 1] * fx * (1 - fy) +
                crease[i + w] * (1 - fx) * fy + crease[i + w + 1] * fx * fy
            return min(1.5f, value / scale)
        }

        return LineKey.entries.associateWith { key ->
            if (guides != null && key in guides && guides[key] == null) return@associateWith emptyList()
            val guide = guides?.get(key)?.takeIf { it.size >= 3 }
            val default = PRIORS.getValue(key)
            val path = if (guide != null) {
                snap(resample(guide.map(::px)), GUIDE_CORRIDOR * palmWidth, GUIDE_WEIGHT, ::darkness)
            } else {
                snap(resample(default.points.map(::fromPalm)), default.corridor * palmWidth, PRIOR_WEIGHT, ::darkness)
            }
            path.map { Pt((it.x / w).coerceIn(0f, 1f), (it.y / h).coerceIn(0f, 1f)) }
        }
    }

    /** Thin dark valleys on the palm. Anything off the palm is ignored, such as the hand's dark edge. */
    private fun creaseMap(image: GrayImage, palmWidth: Float, core: List<Pt>, outer: List<Pt>): FloatArray {
        val w = image.width
        val h = image.height
        val fine = Images.boxBlur(image, 1)
        val coarse = Images.boxBlur(image, max(3, (palmWidth * 0.06f).roundToInt()))
        val crease = FloatArray(w * h)
        val x0 = max(0, floor(outer.minOf { it.x }).toInt())
        val x1 = min(w - 1, ceil(outer.maxOf { it.x }).toInt())
        val y0 = max(0, floor(outer.minOf { it.y }).toInt())
        val y1 = min(h - 1, ceil(outer.maxOf { it.y }).toInt())
        for (y in y0..y1) for (x in x0..x1) {
            val i = y * w + x
            val weight = when {
                inside(core, x.toFloat(), y.toFloat()) -> 1f
                inside(outer, x.toFloat(), y.toFloat()) -> MASK_OUTER_WEIGHT
                else -> 0f
            }
            crease[i] = weight * max(0f, (coarse[i] - fine[i]) / (coarse[i] + 12))
        }
        return crease
    }

    /** Moves a path sideways, at most [radius] pixels, onto the darkest smooth route. */
    private fun snap(prior: List<Pt>, radius: Float, priorWeight: Float, darkness: (Pt) -> Float): List<Pt> {
        val normals = prior.indices.map { i ->
            val a = prior[max(0, i - 1)]
            val b = prior[min(prior.lastIndex, i + 1)]
            val len = hypot(b.x - a.x, b.y - a.y).takeIf { it > 0 } ?: 1f
            Pt(-(b.y - a.y) / len, (b.x - a.x) / len)
        }
        fun rel(k: Int) = k / (OFFSETS - 1f) * 2 - 1
        fun at(i: Int, k: Int) = Pt(prior[i].x + normals[i].x * rel(k) * radius, prior[i].y + normals[i].y * rel(k) * radius)
        fun cost(i: Int, k: Int) = -darkness(at(i, k)) + priorWeight * rel(k) * rel(k)

        var total = FloatArray(OFFSETS) { cost(0, it) }
        val from = Array(prior.size) { IntArray(OFFSETS) }
        for (i in 1 until prior.size) {
            total = FloatArray(OFFSETS) { k ->
                var best = Float.MAX_VALUE
                for (j in max(0, k - MAX_JUMP)..min(OFFSETS - 1, k + MAX_JUMP)) {
                    val d = j - k
                    val c = total[j] + SMOOTH_WEIGHT * d * d / (MAX_JUMP * MAX_JUMP)
                    if (c < best) {
                        best = c
                        from[i][k] = j
                    }
                }
                best + cost(i, k)
            }
        }
        var k = total.indices.minBy { total[it] }
        val path = arrayOfNulls<Pt>(prior.size)
        for (i in prior.lastIndex downTo 0) {
            path[i] = at(i, k)
            k = from[i][k]
        }
        val points = path.map { it!! }
        // Light smoothing so the line flows like a pen stroke.
        return points.mapIndexed { i, p ->
            if (i == 0 || i == points.lastIndex) p
            else Pt((points[i - 1].x + 2 * p.x + points[i + 1].x) / 4, (points[i - 1].y + 2 * p.y + points[i + 1].y) / 4)
        }
    }

    /** Smooth curve through the points, as [STATIONS] evenly spaced points. */
    private fun resample(ctrl: List<Pt>): List<Pt> {
        val p = listOf(ctrl.first()) + ctrl + ctrl.last()
        val dense = ArrayList<Pt>()
        for (i in 1 until p.size - 2) for (step in 0 until 20) {
            val t = step / 20f
            fun f(a: Float, b: Float, c: Float, d: Float) =
                0.5f * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
            dense.add(Pt(f(p[i - 1].x, p[i].x, p[i + 1].x, p[i + 2].x), f(p[i - 1].y, p[i].y, p[i + 1].y, p[i + 2].y)))
        }
        dense.add(ctrl.last())
        val lengths = FloatArray(dense.size)
        for (i in 1 until dense.size) lengths[i] = lengths[i - 1] + hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y)
        var j = 0
        return List(STATIONS) { i ->
            val target = lengths.last() * i / (STATIONS - 1)
            while (j < lengths.size - 2 && lengths[j + 1] < target) j++
            val segment = (lengths[j + 1] - lengths[j]).takeIf { it > 0 } ?: 1f
            val t = min(1f, (target - lengths[j]) / segment)
            Pt(dense[j].x + (dense[j + 1].x - dense[j].x) * t, dense[j].y + (dense[j + 1].y - dense[j].y) * t)
        }
    }

    private fun inside(polygon: List<Pt>, x: Float, y: Float): Boolean {
        var result = false
        var j = polygon.lastIndex
        for (i in polygon.indices) {
            val a = polygon[i]
            val b = polygon[j]
            if ((a.y > y) != (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) result = !result
            j = i
        }
        return result
    }

    private fun scalePolygon(polygon: List<Pt>, k: Float): List<Pt> {
        val cx = polygon.map { it.x }.average().toFloat()
        val cy = polygon.map { it.y }.average().toFloat()
        return polygon.map { Pt(cx + (it.x - cx) * k, cy + (it.y - cy) * k) }
    }
}
