import { StyleSheet, Text, View } from 'react-native';
import type { Totals } from '../lib/analytics';
import { formatRupiah, formatSigned } from '../lib/money';
import { colors } from '../theme';
import { Card } from './ui';

export function SummaryCards({ totals }: { totals: Totals }) {
  const items = [
    { label: 'Pemasukan', value: formatSigned(totals.income, 'income'), color: colors.income },
    { label: 'Pengeluaran', value: formatSigned(totals.expense, 'expense'), color: colors.expense },
    { label: 'Selisih', value: formatRupiah(totals.net), color: colors.text },
  ];
  return (
    <View style={styles.row}>
      {items.map((item) => (
        <Card key={item.label} style={styles.card}>
          <Text style={styles.label}>{item.label}</Text>
          <Text style={[styles.value, { color: item.color }]} numberOfLines={1} adjustsFontSizeToFit>
            {item.value}
          </Text>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { flexGrow: 1, flexBasis: '30%', minWidth: 104, padding: 10, gap: 4 },
  label: { fontSize: 12, color: colors.muted },
  value: { fontSize: 16, fontWeight: '700' },
});
