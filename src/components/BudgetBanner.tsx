import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import { budgetLevel, budgetMessage } from '../lib/budget';
import { colors } from '../theme';

export function BudgetBanner({ spent, limit }: { spent: number; limit: number }) {
  const level = budgetLevel(spent, limit);
  const icon = level === 'over' ? 'alert-circle' : level === 'warn' ? 'warning' : 'wallet-outline';
  return (
    <View
      style={[
        styles.banner,
        level === 'warn' && { backgroundColor: colors.warnSoft },
        level === 'over' && { backgroundColor: colors.overSoft },
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
      <Text style={styles.text}>{budgetMessage(spent, limit)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
  },
  text: { flex: 1, fontSize: 13, color: colors.text },
});
