package com.palmvision.app

import android.graphics.Color
import android.os.Bundle
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import com.palmvision.app.ui.BirthChartScreen
import com.palmvision.app.ui.CompatScreen
import com.palmvision.app.ui.HistoryScreen
import com.palmvision.app.ui.HoroscopeScreen
import com.palmvision.app.ui.HomeScreen
import com.palmvision.app.ui.PalmTheme
import com.palmvision.app.ui.ResultScreen
import com.palmvision.app.ui.ScanScreen
import com.palmvision.app.ui.SignScreen
import com.palmvision.app.ui.ZodiacScreen
import com.palmvision.app.ui.nightSky

// AppCompatActivity (not ComponentActivity) so the in-app language switch works on every Android version.
class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Dark night-sky screens: light status and navigation bar icons.
        val bars = SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(bars, bars)
        setContent {
            val vm: PalmViewModel = viewModel()
            val compat: CompatViewModel = viewModel()
            val astro: AstroViewModel = viewModel()
            PalmTheme {
                Box(Modifier.fillMaxSize().nightSky().safeDrawingPadding()) {
                    BackHandler(enabled = vm.screen != Screen.HOME) {
                        if (vm.screen != Screen.COMPAT || !compat.back()) vm.back()
                    }
                    AnimatedContent(vm.screen, transitionSpec = { fadeIn() togetherWith fadeOut() }, label = "screen") { screen ->
                        when (screen) {
                            Screen.HOME -> HomeScreen(vm)
                            Screen.SCAN -> ScanScreen(vm)
                            Screen.RESULT -> ResultScreen(vm)
                            Screen.HISTORY -> HistoryScreen(vm)
                            Screen.ZODIAC -> ZodiacScreen(vm)
                            Screen.SIGN -> SignScreen(vm)
                            Screen.COMPAT -> CompatScreen(vm, compat)
                            Screen.HOROSCOPE -> HoroscopeScreen(vm, astro)
                            Screen.CHART -> BirthChartScreen(vm, astro)
                        }
                    }
                }
            }
        }
    }
}
