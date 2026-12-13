package com.palmvision.app.ui

import com.palmvision.app.data.LineKey

/** Line art of an open left palm, drawn in a 260 x 410 box. Same paths as the website. */
const val PALM_ART_WIDTH = 260f
const val PALM_ART_HEIGHT = 410f
const val PALM_OUTLINE =
    "M104 392 C101 352 95 322 86 292 C72 264 54 238 38 210 C28 192 31 172 47 171 C59 170 68 182 78 198 C88 214 94 224 100 228" +
        " L98 122 C97 99 124 97 124 121" +
        " L126 196" +
        " L131 94 C131 69 159 69 159 94" +
        " L161 194" +
        " L169 106 C170 83 197 85 195 109" +
        " L191 204" +
        " L206 142 C210 121 234 125 230 147" +
        " L216 240 C210 282 207 322 205 352 C204 372 205 384 207 392"

/** Path of each line in the illustration. */
val PALM_ART_LINES = listOf(
    LineKey.HEART to "M214 238 C182 222 142 220 112 212",
    LineKey.HEAD to "M101 242 C132 254 168 266 198 292",
    LineKey.LIFE to "M103 236 C134 272 136 322 120 374",
    LineKey.FATE to "M154 384 C155 334 157 284 160 232",
)
