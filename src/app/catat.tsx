import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MonthGrid, MonthSwitcher } from '../components/Calendar';
import { Button, Card, Chip, Heading, Muted, Segmented } from '../components/ui';
import { useDatabase, useQuery } from '../db/DataProvider';
import {
  addTransaction,
  deleteTransaction,
  expenseTotal,
  getMonthlyBudget,
  getTransaction,
  listCategories,
  updateTransaction,
} from '../db/repo';
import { useToday } from '../hooks/useToday';
import { budgetMessage, crossedThreshold } from '../lib/budget';
import { NOTE_MAX } from '../lib/categories';
import {
  firstDayOfMonth,
  formatDateWithDay,
  isValidDateKey,
  lastDayOfMonth,
  monthOf,
  todayKey,
  type DateKey,
  type MonthKey,
} from '../lib/date';
import { formatAmountInput, parseAmount } from '../lib/money';
import type { TxType } from '../lib/types';
import { colors } from '../theme';

export default function RecordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; type?: string; date?: string }>();
  const editingId = params.id ? Number(params.id) : null;
  const { db, changed } = useDatabase();
  const today = useToday();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();

  const [type, setType] = useState<TxType>(params.type === 'income' ? 'income' : 'expense');
  const [amountText, setAmountText] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  // Tanggal ditetapkan saat form dibuka; lewat tengah malam tidak mengubahnya.
  const [date, setDate] = useState<DateKey>(() =>
    isValidDateKey(params.date) ? params.date : todayKey(),
  );
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [pickerMonth, setPickerMonth] = useState<MonthKey>(() => monthOf(date));
  const [loaded, setLoaded] = useState(editingId === null);
  const [busy, setBusy] = useState(false);
  // Mencegah dua kali ketuk membuat data ganda sebelum tombol sempat dinonaktifkan.
  const saving = useRef(false);

  const categories = useQuery(listCategories, []);

  useEffect(() => {
    if (editingId === null) return;
    getTransaction(db, editingId).then((tx) => {
      if (!tx) return router.back();
      setType(tx.type);
      setAmountText(formatAmountInput(String(tx.amount)));
      setCategoryId(tx.categoryId);
      setDate(tx.date);
      setPickerMonth(monthOf(tx.date));
      setNote(tx.note ?? '');
      setLoaded(true);
    });
  }, [db, editingId, router]);

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      const now = todayKey();
      const from = firstDayOfMonth(monthOf(now));
      const to = lastDayOfMonth(monthOf(now));
      const budget = await getMonthlyBudget(db);
      const before = budget ? await expenseTotal(db, from, to) : 0;

      const input = { categoryId: categoryId ?? 0, amount: parseAmount(amountText), note, date };
      if (editingId === null) await addTransaction(db, input, now);
      else await updateTransaction(db, editingId, input, now);

      changed();
      router.back();

      if (budget) {
        const after = await expenseTotal(db, from, to);
        if (crossedThreshold(before, after, budget)) {
          Alert.alert('Peringatan anggaran', budgetMessage(after, budget));
        }
      }
    } catch (error) {
      saving.current = false;
      setBusy(false);
      Alert.alert('Belum bisa disimpan', (error as Error).message);
    }
  }

  function confirmDelete() {
    Alert.alert('Hapus transaksi?', 'Transaksi yang dihapus tidak bisa dikembalikan.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          if (saving.current || editingId === null) return;
          saving.current = true;
          await deleteTransaction(db, editingId);
          changed();
          router.back();
        },
      },
    ]);
  }

  const word = type === 'income' ? 'Pemasukan' : 'Pengeluaran';

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      <Stack.Screen options={{ title: editingId === null ? `Catat ${word}` : `Ubah ${word}` }} />
      {loaded ? (
        <>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {editingId !== null ? (
              <Segmented
                value={type}
                onChange={(next) => {
                  setType(next);
                  setCategoryId(null);
                }}
                options={[
                  { value: 'income', label: '+ Pemasukan' },
                  { value: 'expense', label: '− Pengeluaran' },
                ]}
              />
            ) : null}

            <Card>
              <Muted>Nominal</Muted>
              <View style={styles.amountRow}>
                <Text style={styles.currency}>{type === 'income' ? '+ Rp' : '− Rp'}</Text>
                <TextInput
                  accessibilityLabel="Nominal dalam Rupiah"
                  style={styles.amount}
                  value={amountText}
                  onChangeText={(text) => setAmountText(formatAmountInput(text))}
                  keyboardType="number-pad"
                  autoFocus={editingId === null}
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                />
              </View>
            </Card>

            <Heading>Kategori</Heading>
            <View style={styles.chips}>
              {categories
                ?.filter((c) => c.type === type)
                .map((c) => (
                  <Chip
                    key={c.id}
                    label={c.name}
                    selected={c.id === categoryId}
                    onPress={() => {
                      setCategoryId(c.id);
                      Keyboard.dismiss();
                    }}
                  />
                ))}
            </View>

            <Heading>Tanggal</Heading>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Ketuk untuk memilih tanggal"
              style={styles.field}
              onPress={() => {
                Keyboard.dismiss();
                setPickerMonth(monthOf(date));
                setPicking(true);
              }}
            >
              <Text style={styles.fieldText}>
                {formatDateWithDay(date)}
                {date === today ? ' (hari ini)' : ''}
              </Text>
            </Pressable>

            <Heading>Catatan (opsional)</Heading>
            <TextInput
              accessibilityLabel="Catatan"
              style={[styles.field, styles.fieldText]}
              value={note}
              onChangeText={setNote}
              maxLength={NOTE_MAX}
              placeholder="Misalnya makan siang"
              placeholderTextColor={colors.muted}
            />
            <Muted style={styles.counter}>
              {note.length}/{NOTE_MAX}
            </Muted>

            {editingId !== null ? (
              <Button label="Hapus transaksi" variant="danger" onPress={confirmDelete} />
            ) : null}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
            <Button label="Simpan" onPress={save} disabled={busy} />
          </View>
        </>
      ) : null}

      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPicking(false)}>
          {/* Menahan ketukan di dalam kartu agar tidak menutup pemilih. */}
          <Pressable onPress={() => {}}>
            <Card>
              <MonthSwitcher month={pickerMonth} onChange={setPickerMonth} maxMonth={monthOf(today)} />
              <MonthGrid
                month={pickerMonth}
                selected={date}
                today={today}
                maxDate={today}
                onChangeMonth={(next) => next <= monthOf(today) && setPickerMonth(next)}
                onSelect={(next) => {
                  setDate(next);
                  setPicking(false);
                }}
              />
              <Button label="Tutup" variant="secondary" onPress={() => setPicking(false)} />
            </Card>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  currency: { fontSize: 24, fontWeight: '700', color: colors.muted },
  amount: { flex: 1, fontSize: 32, fontWeight: '700', color: colors.text, padding: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  field: {
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  fieldText: { fontSize: 15, color: colors.text },
  counter: { textAlign: 'right' },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  backdrop: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.45)' },
});
