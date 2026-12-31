import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  addMonths,
  dayOfMonth,
  DAY_NAMES_SHORT,
  formatDate,
  formatMonth,
  monthGrid,
  type DateKey,
  type MonthKey,
} from '../lib/date';
import { colors } from '../theme';

export type DayMarks = Record<DateKey, { income: boolean; expense: boolean }>;

export function MonthSwitcher({
  month,
  onChange,
  maxMonth,
}: {
  month: MonthKey;
  onChange: (month: MonthKey) => void;
  maxMonth?: MonthKey;
}) {
  const nextDisabled = maxMonth !== undefined && month >= maxMonth;
  return (
    <View style={styles.switcher}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Bulan sebelumnya"
        onPress={() => onChange(addMonths(month, -1))}
        style={styles.arrow}
      >
        <Ionicons name="chevron-back" size={22} color={colors.text} />
      </Pressable>
      <Text accessibilityRole="header" style={styles.monthName}>
        {formatMonth(month)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Bulan berikutnya"
        accessibilityState={{ disabled: nextDisabled }}
        disabled={nextDisabled}
        onPress={() => onChange(addMonths(month, 1))}
        style={[styles.arrow, nextDisabled && styles.faded]}
      >
        <Ionicons name="chevron-forward" size={22} color={colors.text} />
      </Pressable>
    </View>
  );
}

/** Grid bulanan, minggu mulai Senin, bisa digeser antar bulan. */
export function MonthGrid({
  month,
  selected,
  today,
  marks = {},
  maxDate,
  onSelect,
  onChangeMonth,
}: {
  month: MonthKey;
  selected: DateKey;
  today: DateKey;
  marks?: DayMarks;
  maxDate?: DateKey;
  onSelect: (date: DateKey) => void;
  onChangeMonth: (month: MonthKey) => void;
}) {
  const swipe = useMemo(() => {
    const horizontal = (dx: number, dy: number) =>
      Math.abs(dx) > 20 && Math.abs(dx) > Math.abs(dy) * 1.5;
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => horizontal(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => {
        if (g.dx > 40) onChangeMonth(addMonths(month, -1));
        if (g.dx < -40) onChangeMonth(addMonths(month, 1));
      },
    });
  }, [month, onChangeMonth]);

  const cells = monthGrid(month);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <View {...swipe.panHandlers}>
      <View style={styles.week}>
        {DAY_NAMES_SHORT.map((name) => (
          <Text key={name} style={styles.weekday} numberOfLines={1}>
            {name}
          </Text>
        ))}
      </View>
      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.week}>
          {week.map((date, dayIndex) => {
            if (!date) return <View key={dayIndex} style={styles.day} />;
            const mark = marks[date];
            const isSelected = date === selected;
            const disabled = maxDate !== undefined && date > maxDate;
            const label = [
              formatDate(date),
              date === today ? 'hari ini' : null,
              mark?.income ? 'ada pemasukan' : null,
              mark?.expense ? 'ada pengeluaran' : null,
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSelected, disabled }}
                disabled={disabled}
                onPress={() => onSelect(date)}
                style={[
                  styles.day,
                  date === today && styles.today,
                  isSelected && styles.selected,
                  disabled && styles.faded,
                ]}
              >
                <Text style={[styles.dayNumber, isSelected && styles.onSelected]}>
                  {dayOfMonth(date)}
                </Text>
                <Text style={styles.marks}>
                  {/* Teks kosong diukur lebih tinggi daripada baris bertanda; isi spasi. */}
                  {mark?.income || mark?.expense ? null : '\u00A0'}
                  {mark?.income ? (
                    <Text style={{ color: isSelected ? colors.onPrimary : colors.income }}>+</Text>
                  ) : null}
                  {mark?.expense ? (
                    <Text style={{ color: isSelected ? colors.onPrimary : colors.expense }}>−</Text>
                  ) : null}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
  monthName: { fontSize: 17, fontWeight: '700', color: colors.text },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, color: colors.muted, paddingVertical: 4 },
  day: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  today: { borderColor: colors.primary },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  faded: { opacity: 0.3 },
  dayNumber: { fontSize: 15, color: colors.text },
  onSelected: { color: colors.onPrimary, fontWeight: '700' },
  marks: { fontSize: 14, lineHeight: 16, fontWeight: '900' },
});
