import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatSigned } from '../lib/money';
import type { Transaction } from '../lib/types';
import { colors } from '../theme';
import { Card } from './ui';

export function TransactionList({ transactions }: { transactions: Transaction[] }) {
  const router = useRouter();
  return (
    <Card style={styles.card}>
      {transactions.map((tx, index) => (
        <Pressable
          key={tx.id}
          accessibilityRole="button"
          accessibilityHint="Ketuk untuk mengubah atau menghapus"
          onPress={() => router.push({ pathname: '/catat', params: { id: String(tx.id) } })}
          style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
        >
          <View style={styles.info}>
            <Text style={styles.category}>{tx.categoryName}</Text>
            {tx.note ? <Text style={styles.note}>{tx.note}</Text> : null}
          </View>
          <Text
            style={[styles.amount, { color: tx.type === 'income' ? colors.income : colors.expense }]}
          >
            {formatSigned(tx.amount, tx.type)}
          </Text>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 2, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { opacity: 0.6 },
  info: { flex: 1, gap: 2 },
  category: { fontSize: 15, color: colors.text, fontWeight: '600' },
  note: { fontSize: 13, color: colors.muted },
  amount: { fontSize: 15, fontWeight: '700' },
});
