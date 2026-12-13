package com.palmvision.app.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.palmvision.app.PalmViewModel
import com.palmvision.app.R
import com.palmvision.app.data.Hand
import com.palmvision.app.data.HistoryEntry
import com.palmvision.app.data.LineKey
import java.text.DateFormat
import java.util.Date

/** Every reading saved on this phone; open one to read it again, delete it, or clear them all. */
@Composable
fun HistoryScreen(vm: PalmViewModel) {
    val entries = vm.history
    var confirmClear by rememberSaveable { mutableStateOf(false) }
    val locale = LocalConfiguration.current.locales[0]
    val dates = remember(locale) { DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT, locale) }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(ScreenPadding),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        SmallButton(stringResource(R.string.home), { vm.back() }, icon = Icons.Back)
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Eyebrow(stringResource(R.string.history_eyebrow), GoldDim)
            Title(stringResource(R.string.history_page_title))
            Text(stringResource(R.string.history_page_subtitle), color = Color(0xFFA1A1AA))
        }
        GoldButton(stringResource(R.string.history_new_scan), { vm.startScan() }, Modifier.fillMaxWidth(), icon = Icons.Camera)

        GlassCard {
            val count = entries?.size ?: 0
            Title(stringResource(R.string.history_title) + if (count > 0) "  ($count)" else "", style = MaterialTheme.typography.titleLarge)
            Text(stringResource(R.string.history_subtitle), color = Muted, style = MaterialTheme.typography.bodyMedium)

            // Keep (save automatically) or stop saving.
            val keep = stringResource(R.string.history_keep)
            Row(
                Modifier.fillMaxWidth().semantics(mergeDescendants = true) {
                    contentDescription = keep
                    toggleableState = ToggleableState(vm.historyEnabled)
                },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(keep, Modifier.weight(1f), color = Snow)
                Switch(
                    vm.historyEnabled,
                    vm::setKeepHistory,
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color.White,
                        checkedTrackColor = Gold,
                        uncheckedThumbColor = Color.White,
                        uncheckedTrackColor = Color.White.copy(alpha = 0.15f),
                        uncheckedBorderColor = Color.Transparent,
                    ),
                )
            }
            if (!vm.historyEnabled) Notice(stringResource(R.string.history_off), Tone.WARN)

            if (count > 0) {
                if (confirmClear) {
                    EqualRow {
                        GhostButton(stringResource(R.string.history_clear_confirm), {
                            confirmClear = false
                            vm.clearHistory()
                        }, Modifier.weight(1f), color = RedLight, icon = Icons.Trash)
                        GhostButton(stringResource(R.string.cancel), { confirmClear = false }, Modifier.weight(1f), color = Muted)
                    }
                } else {
                    GhostButton(stringResource(R.string.history_clear), { confirmClear = true }, Modifier.fillMaxWidth(), icon = Icons.Trash)
                }
            }

            when {
                entries == null -> Box(Modifier.fillMaxWidth().height(96.dp).background(Color.White.copy(alpha = 0.03f), ButtonShape))
                entries.isEmpty() -> Text(
                    stringResource(R.string.history_empty),
                    Modifier.fillMaxWidth()
                        .drawBehind {
                            val stroke = 1.dp.toPx()
                            drawRoundRect(Faint, cornerRadius = CornerRadius(12.dp.toPx()), style = Stroke(stroke, pathEffect = PathEffect.dashPathEffect(floatArrayOf(stroke * 6, stroke * 4))))
                        }
                        .padding(horizontal = 16.dp, vertical = 24.dp),
                    color = Muted,
                    textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.bodyMedium,
                )
                else -> Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    for (entry in entries) Entry(entry, dates.format(Date(entry.createdAt)), vm)
                }
            }
        }
    }
}

@Composable
private fun Entry(entry: HistoryEntry, date: String, vm: PalmViewModel) {
    Row(
        Modifier.fillMaxWidth().background(Color.White.copy(alpha = 0.02f), ButtonShape).border(1.dp, Faint, ButtonShape).padding(12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.width(64.dp).height(80.dp).clip(RoundedCornerShape(8.dp)).background(Color.Black)) {
            entry.thumbnail?.let { thumb ->
                val image = remember(thumb) { thumb.asImageBitmap() }
                Image(image, null, Modifier.fillMaxSize().graphicsLayer { scaleX = if (entry.mirrored) -1f else 1f }, contentScale = ContentScale.Crop)
            }
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                stringResource(
                    when (entry.hand) {
                        Hand.LEFT -> R.string.hand_left
                        Hand.RIGHT -> R.string.hand_right
                        null -> R.string.history_palm
                    },
                ),
                color = Color.White,
                fontWeight = FontWeight.SemiBold,
                style = MaterialTheme.typography.bodyMedium,
            )
            Text(date, color = Muted, style = MaterialTheme.typography.bodySmall)
            entry.reading.insights[LineKey.HEART]?.let {
                Text(it, color = Color.White.copy(alpha = 0.8f), maxLines = 2, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodySmall)
            }
            Row(Modifier.padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val delete = stringResource(R.string.history_delete_label, date)
                SmallButton(stringResource(R.string.history_open), { vm.openHistory(entry) }, color = Gold)
                SmallButton(stringResource(R.string.history_delete), { vm.deleteHistory(entry.id) }, Modifier.semantics { contentDescription = delete }, color = Muted)
            }
        }
    }
}

private val GoldDim = Color(0xFFD8B56D)
