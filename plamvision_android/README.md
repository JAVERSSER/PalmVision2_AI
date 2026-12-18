# PalmVision for Android

Kotlin app that scans a palm and shows a reading, teaches the 12 zodiac signs, and compares two people (compatibility).
The phone finds the hand and checks the photo.
The PalmVision website (the folder above this one) writes the reading, so the Claude API key never goes into the app.

## Run it

1. The app uses the live website, `https://palm-vision2-ai.vercel.app`, so there is no server to start.
2. In Android Studio: **File > Open**, choose this `plamvision_android` folder, and wait for the Gradle sync to finish.
3. Pick the emulator or a phone and press **Run**.

**Emulator, with the website on your computer:** run `npm run dev` in the folder above, then in the app's **Settings** use `http://10.0.2.2:3000`.

**Scan with the laptop's webcam (emulator):** in Android Studio, open **Device Manager > ⋮ > Edit > Additional settings**,
set the back camera to **webcam0** (and the front camera to **webcam1** if you have one), then restart the emulator with
**Cold Boot Now**. In the scanner, press **Switch camera** if the wrong camera shows, or **Rotate camera** if the picture is sideways.

**Upload a photo:** press **Upload a photo**. It opens the file browser, so a photo can come from Downloads, Files, Drive or the gallery.
On the emulator, first drag the photo from the computer onto the emulator window; it is saved to Downloads.

**Real phone, with the website on your computer** (`npm run dev`):

1. Connect the phone and the computer to the same Wi-Fi.
2. Find the computer's address. On a Mac: `ipconfig getifaddr en0`
3. In the app, open **Settings**, type `http://THAT-ADDRESS:3000`, press **Test connection**, then **Save**.

For sample readings that use no API credit, set `MOCK_AI=1` in the website's `.env.local` and restart `npm run dev`.

## Where things are

Everything is in `app/src/main/java/com/palmvision/app/`:

| Path | What it does |
|---|---|
| `PalmViewModel.kt` | Screens, scan, reading, history, PDF, and the chosen zodiac sign |
| `CompatViewModel.kt` | The compatibility form and its result |
| `AstroViewModel.kt` | The daily horoscope and the birth chart |
| `ui/ScanScreen.kt` | The scanner (same as the website): 6-step progress, camera or upload, "Check your image" review, which hand |
| `ui/CameraScanner.kt` | The live camera with auto-capture and automatic left/right detection |
| `ui/PalmLineReveal.kt` | The animated drawing of the lines on the photo |
| `ui/ResultScreen.kt`, `ui/HistoryScreen.kt` | The reading, and the saved readings |
| `ui/ZodiacScreen.kt`, `ui/SignScreen.kt`, `ui/ZodiacArt.kt` | Zodiac lessons: find your sign, the basics, each sign's lesson and quiz, the glyphs and wheel |
| `ui/CompatScreen.kt` | Compatibility: relation, birth dates or two palm photos, score and full reading |
| `ui/HoroscopeScreen.kt` | Daily horoscope: sign and day picker (±7 days), reading, ratings, lucky facts, do/avoid, the sky today |
| `ui/BirthChartScreen.kt` | Birth chart & Khmer zodiac: chart wheel, Sun/Moon/Rising, Khmer lunar date and animal year, 12 houses, positions |
| `ui/Pickers.kt` | The date and time pickers |
| `vision/` | Hand detection, photo checks and line tracing |
| `data/PalmApi.kt` | Calls to the website |
| `data/PalmChecker.kt` | The palm photo check, shared by the scanner and compatibility |
| `data/Astro.kt` | Horoscope, sky and birth chart data, and the house maths |
| `data/Zodiac.kt`, `data/Content.kt` | Zodiac rules (same as the website's `zodiac.ts`), and the lessons and texts |
| `data/History.kt` | Saved readings, kept only on the phone (up to 30) |

Text is in `app/src/main/res/values/strings.xml` (English) and `values-km/strings.xml` (Khmer).

The horoscope comes from the website's `/api/horoscope`, and the birth chart from `/api/birth-chart/basic` (which also
returns the Khmer calendar).

The zodiac lessons and the zodiac, compatibility, horoscope and birth chart texts come from the website, in `app/src/main/assets/content/en.json` and `km.json`.
After changing the website's lessons (`src/lib/lessons/`) or `messages/*.json`, run `npm run android:content` in the folder above to update them.

## Before publishing

If the website's address changes, update `DEFAULT_SERVER` in `app/build.gradle.kts`. It must use https.
Plain http works in debug builds only.
