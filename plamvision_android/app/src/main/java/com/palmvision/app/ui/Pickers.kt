package com.palmvision.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDefaults
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimeInput
import androidx.compose.material3.TimePickerDefaults
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.palmvision.app.R
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.util.Locale

/** A tappable field that looks like the website's dark inputs. */
@Composable
private fun FieldButton(label: String, icon: ImageVector, value: String?, onClick: () -> Unit, trailing: @Composable RowScope.() -> Unit = {}) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, color = Muted, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
        Surface(
            onClick = onClick,
            modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            shape = ButtonShape,
            color = Night,
            contentColor = Color.White,
            border = BorderStroke(1.dp, Faint),
        ) {
            Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(icon, null, Modifier.size(18.dp), tint = Gold)
                Text(value ?: "—", Modifier.weight(1f))
                trailing()
            }
        }
    }
}

/** A birth date: tapping opens a calendar that stops at today. [trailing] shows extra details, such as the sign. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BirthDateField(label: String, value: LocalDate?, locale: String, onPick: (LocalDate) -> Unit, trailing: @Composable RowScope.() -> Unit = {}) {
    var open by remember { mutableStateOf(false) }
    val text = value?.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).withLocale(Locale.forLanguageTag(locale)))
    FieldButton(label, Icons.Calendar, text, { open = true }, trailing)
    if (!open) return

    fun millis(date: LocalDate) = date.atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli()
    val today = millis(LocalDate.now())
    val state = rememberDatePickerState(
        initialSelectedDateMillis = value?.let(::millis),
        initialDisplayedMonthMillis = millis(value ?: LocalDate.of(2000, 1, 1)),
        yearRange = 1900..LocalDate.now().year,
        selectableDates = object : SelectableDates {
            override fun isSelectableDate(utcTimeMillis: Long) = utcTimeMillis <= today
        },
    )
    val colors = DatePickerDefaults.colors(
        containerColor = Glass,
        selectedDayContainerColor = Gold,
        selectedDayContentColor = Night,
        todayDateBorderColor = Gold,
        selectedYearContainerColor = Gold,
        selectedYearContentColor = Night,
    )
    DatePickerDialog(
        onDismissRequest = { open = false },
        confirmButton = {
            TextButton({
                state.selectedDateMillis?.let { onPick(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate()) }
                open = false
            }) { Text(stringResource(R.string.save), color = Gold, fontWeight = FontWeight.Bold) }
        },
        dismissButton = { TextButton({ open = false }) { Text(stringResource(R.string.cancel), color = Snow) } },
        colors = colors,
    ) {
        DatePicker(state, colors = colors)
    }
}

/** An optional time of day (24-hour), with a way to clear it. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TimeField(label: String, value: LocalTime?, onPick: (LocalTime?) -> Unit) {
    var open by remember { mutableStateOf(false) }
    FieldButton(label, Icons.History, value?.format(DateTimeFormatter.ofPattern("HH:mm")), { open = true }) {
        if (value != null) {
            Text(
                stringResource(R.string.chart_time_clear),
                Modifier.padding(start = 4.dp),
                color = GoldLight,
                fontWeight = FontWeight.SemiBold,
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
    if (!open) return
    val state = rememberTimePickerState(value?.hour ?: 12, value?.minute ?: 0, is24Hour = true)
    AlertDialog(
        onDismissRequest = { open = false },
        containerColor = Glass,
        title = { Text(label, color = Color.White) },
        text = {
            TimeInput(
                state,
                colors = TimePickerDefaults.colors(
                    timeSelectorSelectedContainerColor = Gold.copy(alpha = 0.25f),
                    timeSelectorSelectedContentColor = GoldLight,
                    timeSelectorUnselectedContainerColor = Night,
                    timeSelectorUnselectedContentColor = Snow,
                ),
            )
        },
        confirmButton = {
            TextButton({
                onPick(LocalTime.of(state.hour, state.minute))
                open = false
            }) { Text(stringResource(R.string.save), color = Gold, fontWeight = FontWeight.Bold) }
        },
        dismissButton = {
            TextButton({
                if (value != null) onPick(null)
                open = false
            }) { Text(stringResource(if (value != null) R.string.chart_time_clear else R.string.cancel), color = Snow) }
        },
    )
}
