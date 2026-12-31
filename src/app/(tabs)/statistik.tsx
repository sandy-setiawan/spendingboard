import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ScreenScroll } from '../../components/ScreenScroll';
import { BudgetBanner } from '../../components/BudgetBanner';
import { MonthSwitcher } from '../../components/Calendar';
import { CategoryChart, DailyChart } from '../../components/Charts';
import { SummaryCards } from '../../components/SummaryCards';
import { Card, Heading, Muted, Segmented } from '../../components/ui';
import { useQuery } from '../../db/DataProvider';
import { getMonthlyBudget, listTransactions } from '../../db/repo';
import { useToday } from '../../hooks/useToday';
import { analyze, monthPeriod, PROJECTION_MIN_DAY, weekPeriod } from '../../lib/analytics';
import { formatDayMonth, monthOf, type MonthKey } from '../../lib/date';
import { formatPercent, formatRupiah } from '../../lib/money';
import { colors } from '../../theme';

export default function StatisticsScreen() {
  const today = useToday();
  const { width } = useWindowDimensions();
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [pickedMonth, setPickedMonth] = useState<MonthKey | null>(null);
  const month = pickedMonth ?? monthOf(today);

  const data = useQuery(
    async (db) => {
      const period = mode === 'month' ? monthPeriod(month, today) : weekPeriod(today);
      const [transactions, budget] = await Promise.all([
        listTransactions(db, period.previousStart, period.end),
        getMonthlyBudget(db),
      ]);
      return { period, budget, analysis: analyze(transactions, period) };
    },
    [mode, month, today],
  );

  const analysis = data?.analysis;
  const period = data?.period;
  const compareLabel = period?.mode === 'week' ? 'Dibanding minggu lalu' : 'Dibanding bulan lalu';

  return (
    <ScreenScroll>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'month', label: 'Bulanan' },
          { value: 'week', label: 'Minggu ini' },
        ]}
      />
      {mode === 'month' ? (
        <MonthSwitcher month={month} onChange={setPickedMonth} maxMonth={monthOf(today)} />
      ) : null}

      {data && analysis && period ? (
        <>
          {period.mode === 'week' ? (
            <Muted style={styles.center}>
              {formatDayMonth(period.start)} – {formatDayMonth(period.end)}
            </Muted>
          ) : null}

          {analysis.insights.length > 0 ? (
            <Card style={styles.insights}>
              {analysis.insights.map((insight) => (
                <View key={insight.text} style={styles.insight}>
                  <Ionicons name="bulb-outline" size={18} color={colors.primary} />
                  <Text style={styles.insightText}>{insight.text}</Text>
                </View>
              ))}
            </Card>
          ) : null}

          <SummaryCards totals={analysis.totals} />

          {period.mode === 'month' && period.isCurrent && data.budget ? (
            <BudgetBanner spent={analysis.totals.expense} limit={data.budget} />
          ) : null}

          <View style={styles.metrics}>
            <Metric label="Rata-rata harian" value={formatRupiah(analysis.averageDaily)} />
            <Metric
              label="Rasio pengeluaran"
              value={analysis.expenseRatio === null ? '–' : formatPercent(analysis.expenseRatio)}
              hint="dari pemasukan"
            />
            {analysis.change !== null ? (
              <Metric
                label={compareLabel}
                value={
                  Math.round(analysis.change) === 0
                    ? 'Tetap'
                    : `${analysis.change > 0 ? '▲ Naik' : '▼ Turun'} ${formatPercent(Math.abs(analysis.change))}`
                }
                hint="pengeluaran, rentang yang sama"
              />
            ) : null}
            {analysis.projection !== null ? (
              <Metric
                label="Proyeksi akhir bulan"
                value={formatRupiah(analysis.projection)}
                hint="perkiraan"
              />
            ) : null}
          </View>
          {period.mode === 'month' && period.isCurrent && period.elapsed < PROJECTION_MIN_DAY ? (
            <Muted>Proyeksi muncul mulai tanggal {PROJECTION_MIN_DAY}.</Muted>
          ) : null}

          {analysis.totals.expense > 0 ? (
            <>
              <Card>
                <Heading>Ke mana uang pergi</Heading>
                <CategoryChart categories={analysis.categories} />
              </Card>
              <Card>
                <Heading>Pengeluaran harian</Heading>
                {/* Dikurangi padding layar dan kartu. */}
                <DailyChart daily={analysis.daily} width={width - 62} />
              </Card>
            </>
          ) : (
            <Muted style={styles.empty}>Belum ada pengeluaran pada periode ini.</Muted>
          )}
        </>
      ) : null}
    </ScreenScroll>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card style={styles.metric}>
      <Muted>{label}</Muted>
      <Text style={styles.metricValue}>{value}</Text>
      {hint ? <Muted style={styles.hint}>{hint}</Muted> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  insights: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  insight: { flexDirection: 'row', gap: 8 },
  insightText: { flex: 1, fontSize: 14, color: colors.text },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexGrow: 1, flexBasis: '45%', gap: 2 },
  metricValue: { fontSize: 18, fontWeight: '700', color: colors.text },
  hint: { fontSize: 12 },
  empty: { textAlign: 'center', paddingVertical: 32 },
});
