import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ScreenScroll } from '../../components/ScreenScroll';
import { MonthGrid, MonthSwitcher, type DayMarks } from '../../components/Calendar';
import { SummaryCards } from '../../components/SummaryCards';
import { TransactionList } from '../../components/TransactionList';
import { Button, Card, Heading, Muted } from '../../components/ui';
import { useQuery } from '../../db/DataProvider';
import { listTransactions } from '../../db/repo';
import { useToday } from '../../hooks/useToday';
import { totals } from '../../lib/analytics';
import {
  dateInMonth,
  firstDayOfMonth,
  formatDateWithDay,
  lastDayOfMonth,
  monthOf,
  type DateKey,
  type MonthKey,
} from '../../lib/date';

export default function CalendarScreen() {
  const router = useRouter();
  const today = useToday();
  const [selected, setSelected] = useState<DateKey>(today);
  const month = monthOf(selected);

  const data = useQuery(
    async (db) => ({
      month,
      transactions: await listTransactions(db, firstDayOfMonth(month), lastDayOfMonth(month)),
    }),
    [month],
  );
  const transactions = data?.month === month ? data.transactions : [];

  const marks: DayMarks = {};
  for (const tx of transactions) {
    marks[tx.date] ??= { income: false, expense: false };
    marks[tx.date][tx.type] = true;
  }
  const ofDay = transactions.filter((tx) => tx.date === selected);
  const isFuture = selected > today;

  const changeMonth = useCallback(
    (next: MonthKey) => setSelected(next === monthOf(today) ? today : dateInMonth(next, 1)),
    [today],
  );

  const add = (type: 'income' | 'expense') =>
    router.push({ pathname: '/catat', params: { type, date: selected } });

  return (
    <ScreenScroll>
      <Card>
        <MonthSwitcher month={month} onChange={changeMonth} />
        <MonthGrid
          month={month}
          selected={selected}
          today={today}
          marks={marks}
          onSelect={setSelected}
          onChangeMonth={changeMonth}
        />
      </Card>
      <Heading>{formatDateWithDay(selected)}</Heading>
      {ofDay.length > 0 ? (
        <>
          <SummaryCards totals={totals(ofDay)} />
          <TransactionList transactions={ofDay} />
        </>
      ) : (
        <Muted style={styles.empty}>
          {isFuture ? 'Tanggal masa depan belum bisa dicatat.' : 'Belum ada transaksi di tanggal ini.'}
        </Muted>
      )}
      {!isFuture ? (
        <View style={styles.actions}>
          <Button
            label="+ Pendapatan"
            variant="secondary"
            style={styles.action}
            onPress={() => add('income')}
          />
          <Button label="− Pengeluaran" style={styles.action} onPress={() => add('expense')} />
        </View>
      ) : null}
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  empty: { textAlign: 'center', paddingVertical: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  action: { flexGrow: 1, flexBasis: '45%' },
});
