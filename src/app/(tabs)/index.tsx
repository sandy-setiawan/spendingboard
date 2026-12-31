import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ScreenScroll } from '../../components/ScreenScroll';
import { BudgetBanner } from '../../components/BudgetBanner';
import { SummaryCards } from '../../components/SummaryCards';
import { TransactionList } from '../../components/TransactionList';
import { Button, Card, Heading, Muted } from '../../components/ui';
import { useDatabase, useQuery } from '../../db/DataProvider';
import { expenseTotal, getMonthlyBudget, listTransactions } from '../../db/repo';
import { useToday } from '../../hooks/useToday';
import { totals } from '../../lib/analytics';
import {
  firstDayOfMonth,
  formatDateWithDay,
  isLastDayOfMonth,
  lastDayOfMonth,
  monthOf,
} from '../../lib/date';
import { saveMonthlyReport } from '../../services/report';
import { announceSaved, announceSaveError } from '../../services/saveFile';
import { colors } from '../../theme';

export default function TodayScreen() {
  const router = useRouter();
  const today = useToday();
  const month = monthOf(today);
  const { db } = useDatabase();
  const [saving, setSaving] = useState(false);

  const data = useQuery(
    async (database) => {
      const [transactions, monthTransactions, budget, spent] = await Promise.all([
        listTransactions(database, today, today),
        listTransactions(database, firstDayOfMonth(month), lastDayOfMonth(month)),
        getMonthlyBudget(database),
        expenseTotal(database, firstDayOfMonth(month), lastDayOfMonth(month)),
      ]);
      return { date: today, transactions, monthCount: monthTransactions.length, budget, spent };
    },
    [today],
  );

  async function downloadReport() {
    setSaving(true);
    try {
      announceSaved('Laporan tersimpan', await saveMonthlyReport(db, month));
    } catch (error) {
      announceSaveError(error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenScroll>
        <Heading>{formatDateWithDay(today)}</Heading>
        {data && data.date === today ? (
          <>
            {isLastDayOfMonth(today) && data.monthCount > 0 ? (
              <Card style={styles.report}>
                <Heading>Laporan bulan ini siap diunduh</Heading>
                <Button
                  label={saving ? 'Membuat PDF…' : 'Unduh PDF'}
                  disabled={saving}
                  onPress={downloadReport}
                />
              </Card>
            ) : null}
            {data.budget ? <BudgetBanner spent={data.spent} limit={data.budget} /> : null}
            <SummaryCards totals={totals(data.transactions)} />
            {data.transactions.length > 0 ? (
              <TransactionList transactions={data.transactions} />
            ) : (
              <Muted style={styles.empty}>Belum ada riwayat pencatatan untuk hari ini</Muted>
            )}
          </>
        ) : null}
      </ScreenScroll>
      <View style={styles.actions}>
        <Button
          label="+ Pendapatan"
          variant="secondary"
          style={styles.action}
          onPress={() => router.push({ pathname: '/catat', params: { type: 'income' } })}
        />
        <Button
          label="− Pengeluaran"
          style={styles.action}
          onPress={() => router.push({ pathname: '/catat', params: { type: 'expense' } })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  report: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  empty: { textAlign: 'center', paddingVertical: 40, fontSize: 15 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    padding: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  action: { flexGrow: 1, flexBasis: '45%' },
});
