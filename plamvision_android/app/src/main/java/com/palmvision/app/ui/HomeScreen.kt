package com.palmvision.app.ui

import androidx.appcompat.app.AppCompatDelegate
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.os.LocaleListCompat
import com.palmvision.app.BuildConfig
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import com.palmvision.app.Screen
import com.palmvision.app.data.PalmApi
import kotlinx.coroutines.launch

/** The app's language, as the server calls it. */
@Composable
fun currentLocale(): String = if (LocalConfiguration.current.locales[0].language == "km") "km" else "en"

@Composable
fun HomeScreen(vm: PalmViewModel) {
    var settings by rememberSaveable { mutableStateOf(false) }
    val khmer = currentLocale() == "km"
    val saved = vm.history?.size ?: 0

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(stringResource(R.string.app_name), Modifier.weight(1f), color = Color.White, style = MaterialTheme.typography.titleLarge)
            SmallButton(
                if (khmer) "English" else "ខ្មែរ",
                { AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(if (khmer) "en" else "km")) },
                icon = Icons.Globe,
            )
            IconButton({ settings = true }) { Icon(Icons.Settings, stringResource(R.string.settings), Modifier.size(22.dp), tint = Snow) }
        }

        GlassCard(padding = 0.dp) {
            Box(Modifier.fillMaxWidth().height(300.dp).padding(24.dp), contentAlignment = Alignment.Center) {
                PalmDrawing(Gold, Modifier.fillMaxSize(), lines = true, stroke = 4f, glow = true)
            }
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Eyebrow(stringResource(R.string.scan_eyebrow))
            Title(stringResource(R.string.home_title), style = MaterialTheme.typography.headlineLarge.copy(textAlign = TextAlign.Center))
            Text(stringResource(R.string.home_body), color = Muted, textAlign = TextAlign.Center)
        }
        GoldButton(stringResource(R.string.photo_scan), { vm.startScan() }, Modifier.fillMaxWidth(), icon = Icons.Camera)
        val c = content()
        EqualRow {
            FeatureTile(stringResource(R.string.horo_title), Icons.Sun, Modifier.weight(1f)) { vm.openHoroscope() }
            FeatureTile(c.t("nav.birthChart"), Icons.Wheel, Modifier.weight(1f)) { vm.show(Screen.CHART) }
        }
        EqualRow {
            FeatureTile(c.t("nav.zodiac"), Icons.Stars, Modifier.weight(1f)) { vm.show(Screen.ZODIAC) }
            FeatureTile(c.t("nav.compatibility"), Icons.Heart, Modifier.weight(1f)) { vm.show(Screen.COMPAT) }
        }
        vm.mySign?.let { sign ->
            // The website's "Your sign" shortcut.
            Surface(
                onClick = { vm.openHoroscope(sign) },
                modifier = Modifier.fillMaxWidth(),
                shape = CardShape,
                color = Glass.copy(alpha = 0.8f),
                contentColor = Snow,
                border = BorderStroke(1.dp, Gold.copy(alpha = 0.4f)),
            ) {
                Row(Modifier.padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    GlyphBadge(sign, 48.dp)
                    Column(Modifier.weight(1f)) {
                        Text(c.t("signPage.mySignHome.title", "sign" to c.name(sign)), color = Color.White, fontWeight = FontWeight.SemiBold)
                        Text(stringResource(R.string.horo_read) + " →", color = GoldLight, style = MaterialTheme.typography.bodyMedium)
                    }
                    SmallButton(c.t("signPage.mySignHome.change"), { vm.show(Screen.ZODIAC) })
                }
            }
        }
        GhostButton(
            stringResource(R.string.history_title) + if (saved > 0) "  ($saved)" else "",
            { vm.show(Screen.HISTORY) },
            Modifier.fillMaxWidth(),
            icon = Icons.History,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Lock, null, Modifier.padding(top = 2.dp).size(16.dp), tint = Muted)
            Text(stringResource(R.string.privacy), color = Muted, style = MaterialTheme.typography.bodySmall)
        }
        Text(stringResource(R.string.disclaimer), color = Color.White.copy(alpha = 0.5f), textAlign = TextAlign.Center, style = MaterialTheme.typography.bodySmall)
    }
    if (settings) SettingsDialog(vm) { settings = false }
}

/** A big square button to one of the app's other features. */
@Composable
private fun FeatureTile(label: String, icon: ImageVector, modifier: Modifier, onClick: () -> Unit) {
    Surface(onClick = onClick, modifier = modifier.heightIn(min = 130.dp), shape = CardShape, color = Glass.copy(alpha = 0.8f), contentColor = Snow, border = BorderStroke(1.dp, Faint)) {
        Column(Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            IconBadge(icon, 44.dp)
            Text(label, color = Color.White, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
        }
    }
}

@Composable
private fun SettingsDialog(vm: PalmViewModel, close: () -> Unit) {
    var text by rememberSaveable { mutableStateOf(vm.server) }
    var message by remember { mutableStateOf<Int?>(null) }
    var testing by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val address = PalmApi.normalizeServer(text)

    AlertDialog(
        onDismissRequest = close,
        containerColor = Glass,
        titleContentColor = Color.White,
        textContentColor = Snow,
        title = { Text(stringResource(R.string.settings)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    text,
                    {
                        text = it
                        message = null
                    },
                    label = { Text(stringResource(R.string.server_label)) },
                    isError = address == null,
                    supportingText = if (address == null) ({ Text(stringResource(R.string.server_invalid)) }) else null,
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = Gold, unfocusedBorderColor = Faint, focusedLabelColor = Gold, cursorColor = Gold),
                )
                Text(stringResource(R.string.server_hint, BuildConfig.DEFAULT_SERVER), color = Muted, style = MaterialTheme.typography.bodyMedium)
                GhostButton(
                    stringResource(R.string.server_test),
                    {
                        testing = true
                        message = null
                        scope.launch {
                            val ok = vm.testServer(address!!)
                            message = if (ok) R.string.server_ok else R.string.error_no_connection
                            testing = false
                        }
                    },
                    Modifier.fillMaxWidth(),
                    enabled = address != null && !testing,
                )
                if (testing) Spinner(size = 22.dp)
                message?.let { Notice(stringResource(it), if (it == R.string.server_ok) Tone.OK else Tone.FAIL) }
            }
        },
        confirmButton = {
            TextButton(
                {
                    vm.saveServer(address!!)
                    close()
                },
                enabled = address != null,
            ) { Text(stringResource(R.string.save), color = Gold, fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton(close) { Text(stringResource(R.string.cancel), color = Snow) } },
    )
}
