import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart, PieChart } from 'react-native-gifted-charts';
import type { CategoryTotal } from '../lib/analytics';
import { dayOfMonth, formatDayMonth, type DateKey } from '../lib/date';
import { formatCompact, formatPercent, formatRupiah } from '../lib/money';
import { chartOther, chartSeries, colors } from '../theme';
import { Muted } from './ui';

const LABEL_WIDTH = 24;

/** Warna mengikuti kategori, bukan peringkatnya, sejauh tidak bentrok. */
function assignColors(ids: number[]): Map<number, string> {
  const free = new Set(chartSeries.keys());
  const result = new Map<number, string>();
  for (const id of [...ids].sort((a, b) => a - b)) {
    let slot = (id - 1) % chartSeries.length;
    while (!free.has(slot)) slot = (slot + 1) % chartSeries.length;
    free.delete(slot);
    result.set(id, chartSeries[slot]);
  }
  return result;
}

/** Donat ditambah peringkat; nama dan angka di daftar menjadi legendanya. */
export function CategoryChart({ categories }: { categories: CategoryTotal[] }) {
  const main = categories.slice(0, chartSeries.length);
  const restTotal = categories.slice(chartSeries.length).reduce((sum, c) => sum + c.total, 0);
  const palette = assignColors(main.map((c) => c.categoryId));
  const slices = main.map((c) => ({ value: c.total, color: palette.get(c.categoryId) }));
  if (restTotal > 0) slices.push({ value: restTotal, color: chartOther });

  return (
    <View style={styles.category}>
      <View accessible={false} importantForAccessibility="no-hide-descendants">
        <PieChart
          data={slices}
          donut
          radius={90}
          innerRadius={58}
          innerCircleColor={colors.surface}
          strokeWidth={slices.length > 1 ? 2 : 0}
          strokeColor={colors.surface}
        />
      </View>
      <View style={styles.ranking}>
        {categories.map((c, index) => (
          <View key={c.categoryId} style={styles.rankRow}>
            <View
              style={[styles.swatch, { backgroundColor: palette.get(c.categoryId) ?? chartOther }]}
            />
            <Text style={styles.rankName}>
              {index + 1}. {c.name}
            </Text>
            <View style={styles.rankValues}>
              <Text style={styles.rankTotal}>{formatRupiah(c.total)}</Text>
              <Muted>{formatPercent(c.share, 1)}</Muted>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function DailyChart({
  daily,
  width,
}: {
  daily: { date: DateKey; total: number }[];
  width: number;
}) {
  const [picked, setPicked] = useState<DateKey | null>(null);
  const selected = daily.find((d) => d.date === picked);

  const axisWidth = 44;
  const plot = width - axisWidth;
  const slot = plot / daily.length;
  const barWidth = Math.max(4, Math.min(24, slot - 2));
  const spacing = Math.max(2, slot - barWidth);
  const max = Math.max(...daily.map((d) => d.total));
  // Label sumbu tanggal dijarangkan agar tidak bertumpuk.
  const labelEvery = daily.length > 10 ? 5 : 1;

  return (
    <View style={styles.daily}>
      <Muted>
        {selected
          ? `${formatDayMonth(selected.date)}: ${formatRupiah(selected.total)}`
          : 'Ketuk batang untuk melihat angkanya.'}
      </Muted>
      <BarChart
        data={daily.map((d, index) => {
          const day = dayOfMonth(d.date);
          return {
            value: d.total,
            label: labelEvery === 1 || index === 0 || day % labelEvery === 0 ? String(day) : '',
            labelWidth: LABEL_WIDTH,
            // Label yang lebih lebar dari batang digeser agar tetap di tengah batangnya.
            labelTextStyle: [styles.axis, { transform: [{ translateX: (barWidth - LABEL_WIDTH) / 2 }] }],
            frontColor: picked === d.date ? colors.primary : chartSeries[0],
            onPress: () => setPicked(d.date),
          };
        })}
        width={plot}
        height={150}
        barWidth={barWidth}
        spacing={spacing}
        initialSpacing={2}
        endSpacing={0}
        maxValue={niceMax(max)}
        noOfSections={3}
        barBorderTopLeftRadius={4}
        barBorderTopRightRadius={4}
        yAxisLabelWidth={axisWidth}
        formatYLabel={(label) => formatCompact(Number(label))}
        yAxisTextStyle={styles.axis}
        yAxisThickness={0}
        xAxisColor="#c2c2c2"
        rulesColor="#e7e7e7"
        rulesType="solid"
        disableScroll
      />
    </View>
  );
}

/** Batas sumbu yang membagi rata menjadi tiga bagian dengan angka bulat. */
function niceMax(value: number): number {
  if (value <= 0) return 3;
  const step = value / 3;
  const magnitude = 10 ** Math.floor(Math.log10(step));
  const nice = [1, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * magnitude >= step) ?? 10;
  return nice * magnitude * 3;
}

const styles = StyleSheet.create({
  category: { alignItems: 'center', gap: 12 },
  ranking: { alignSelf: 'stretch', gap: 8 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  rankName: { flex: 1, fontSize: 14, color: colors.text },
  rankValues: { alignItems: 'flex-end' },
  rankTotal: { fontSize: 14, fontWeight: '600', color: colors.text },
  daily: { gap: 8 },
  axis: { fontSize: 10, color: '#666666' },
});
