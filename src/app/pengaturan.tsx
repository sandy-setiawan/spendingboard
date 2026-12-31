import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Heading, Muted, Segmented } from '../components/ui';
import { useDatabase, useQuery } from '../db/DataProvider';
import {
  addCategory,
  deleteCategory,
  getMonthlyBudget,
  getSetting,
  listCategories,
  restoreBackup,
  setSetting,
} from '../db/repo';
import { CATEGORY_NAME_MAX, isBuiltinCategory } from '../lib/categories';
import { formatAmountInput, parseAmount } from '../lib/money';
import type { TxType } from '../lib/types';
import { pickBackup, saveBackup } from '../services/backupFile';
import { cancelReminder, scheduleReminder } from '../services/reminder';
import { announceSaved, announceSaveError } from '../services/saveFile';
import { colors } from '../theme';

export default function SettingsScreen() {
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 16 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <BudgetSection />
        <ReminderSection />
        <BackupSection />
        <CategorySection />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function BudgetSection() {
  const { db, changed } = useDatabase();
  const [text, setText] = useState('');
  const budget = useQuery(getMonthlyBudget, []);

  useEffect(() => {
    if (budget !== undefined) setText(budget ? formatAmountInput(String(budget)) : '');
  }, [budget]);

  async function save() {
    const amount = parseAmount(text);
    await setSetting(db, 'monthly_budget', amount > 0 ? String(amount) : null);
    changed();
    Alert.alert('Anggaran', amount > 0 ? 'Anggaran bulanan disimpan.' : 'Anggaran dimatikan.');
  }

  return (
    <Card>
      <Heading>Anggaran bulanan</Heading>
      <Muted>Peringatan muncul saat pengeluaran mencapai 80% dan 100%. Kosongkan untuk mematikan.</Muted>
      <TextInput
        accessibilityLabel="Batas pengeluaran per bulan"
        style={styles.input}
        value={text}
        onChangeText={(value) => setText(formatAmountInput(value))}
        keyboardType="number-pad"
        placeholder="Batas pengeluaran (Rp)"
        placeholderTextColor={colors.muted}
      />
      <Button label="Simpan anggaran" onPress={save} />
    </Card>
  );
}

const pad2 = (value: number) => String(value).padStart(2, '0');

function ReminderSection() {
  const { db, changed } = useDatabase();
  const stored = useQuery(
    async (database) => ({
      enabled: (await getSetting(database, 'reminder_enabled')) === '1',
      time: (await getSetting(database, 'reminder_time')) ?? '20:00',
    }),
    [],
  );
  if (!stored) return null;
  const [hour, minute] = stored.time.split(':').map(Number);

  async function apply(enabled: boolean, nextHour: number, nextMinute: number) {
    try {
      if (enabled) {
        if (!(await scheduleReminder(nextHour, nextMinute))) {
          Alert.alert('Izin ditolak', 'Aktifkan notifikasi Spending Board di pengaturan ponsel.');
          enabled = false;
        }
      } else {
        await cancelReminder();
      }
      await setSetting(db, 'reminder_enabled', enabled ? '1' : '0');
      await setSetting(db, 'reminder_time', `${pad2(nextHour)}:${pad2(nextMinute)}`);
      changed();
    } catch (error) {
      Alert.alert('Pengingat gagal diatur', (error as Error).message);
    }
  }

  const shift = (hours: number, minutes: number) =>
    apply(true, (hour + hours + 24) % 24, (minute + minutes + 60) % 60);

  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Heading>Pengingat harian</Heading>
        </View>
        <Switch
          accessibilityLabel="Pengingat harian"
          value={stored.enabled}
          onValueChange={(value) => apply(value, hour, minute)}
          trackColor={{ true: colors.primary }}
        />
      </View>
      {stored.enabled ? (
        <View style={styles.time}>
          <Stepper label="Jam" value={pad2(hour)} onDown={() => shift(-1, 0)} onUp={() => shift(1, 0)} />
          <Stepper label="Menit" value={pad2(minute)} onDown={() => shift(0, -5)} onUp={() => shift(0, 5)} />
        </View>
      ) : (
        <Muted>Notifikasi di ponsel pada jam pilihan Anda.</Muted>
      )}
    </Card>
  );
}

function Stepper({
  label,
  value,
  onDown,
  onUp,
}: {
  label: string;
  value: string;
  onDown: () => void;
  onUp: () => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.text, styles.grow]}>{label}</Text>
      <Button label="−" variant="secondary" onPress={onDown} />
      <Text style={styles.stepperValue}>{value}</Text>
      <Button label="+" variant="secondary" onPress={onUp} />
    </View>
  );
}

function BackupSection() {
  const { db, changed } = useDatabase();
  const [busy, setBusy] = useState(false);

  async function exportData() {
    setBusy(true);
    try {
      announceSaved('Cadangan tersimpan', await saveBackup(db));
    } catch (error) {
      announceSaveError(error);
    } finally {
      setBusy(false);
    }
  }

  async function importData() {
    setBusy(true);
    try {
      const backup = await pickBackup();
      if (!backup) return;
      Alert.alert(
        'Ganti semua data?',
        `Cadangan berisi ${backup.transactions.length} transaksi. Semua data di ponsel ini akan diganti.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Ganti',
            style: 'destructive',
            onPress: async () => {
              try {
                await restoreBackup(db, backup);
                changed();
                Alert.alert('Selesai', 'Data berhasil dipulihkan.');
              } catch (error) {
                Alert.alert('Gagal memulihkan', (error as Error).message);
              }
            },
          },
        ],
      );
    } catch (error) {
      Alert.alert('Gagal memulihkan', (error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <Heading>Cadangan data</Heading>
      <Muted>
        Data hanya ada di ponsel ini. Simpan cadangan secara berkala agar tidak hilang bila aplikasi
        dihapus atau ponsel rusak.
      </Muted>
      <Button label="Ekspor cadangan" onPress={exportData} disabled={busy} />
      <Button label="Pulihkan dari file" variant="secondary" onPress={importData} disabled={busy} />
    </Card>
  );
}

function CategorySection() {
  const { db, changed } = useDatabase();
  const categories = useQuery(listCategories, []);
  const [name, setName] = useState('');
  const [type, setType] = useState<TxType>('expense');
  const [isFixed, setFixed] = useState(false);
  const custom = categories?.filter((c) => !isBuiltinCategory(c.id)) ?? [];

  async function add() {
    try {
      await addCategory(db, { name, type, isFixed });
      setName('');
      setFixed(false);
      changed();
    } catch (error) {
      Alert.alert('Kategori belum ditambahkan', (error as Error).message);
    }
  }

  function remove(id: number, label: string) {
    Alert.alert('Hapus kategori?', label, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCategory(db, id);
            changed();
          } catch (error) {
            Alert.alert('Tidak bisa dihapus', (error as Error).message);
          }
        },
      },
    ]);
  }

  return (
    <Card>
      <Heading>Kategori buatan sendiri</Heading>
      {custom.length > 0 ? (
        <>
          <Muted>Ketuk untuk menghapus.</Muted>
          <View style={styles.chips}>
            {custom.map((c) => (
              <Chip
                key={c.id}
                label={`${c.type === 'income' ? '+' : '−'} ${c.name}`}
                selected={false}
                onPress={() => remove(c.id, c.name)}
              />
            ))}
          </View>
        </>
      ) : (
        <Muted>Belum ada.</Muted>
      )}
      <Segmented
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: '− Pengeluaran' },
          { value: 'income', label: '+ Pemasukan' },
        ]}
      />
      <TextInput
        accessibilityLabel="Nama kategori baru"
        style={styles.input}
        value={name}
        onChangeText={setName}
        maxLength={CATEGORY_NAME_MAX}
        placeholder="Nama kategori baru"
        placeholderTextColor={colors.muted}
      />
      {type === 'expense' ? (
        <View style={styles.row}>
          <Text style={[styles.text, styles.grow]}>Biaya tetap (dipakai untuk proyeksi)</Text>
          <Switch
            accessibilityLabel="Biaya tetap"
            value={isFixed}
            onValueChange={setFixed}
            trackColor={{ true: colors.primary }}
          />
        </View>
      ) : null}
      <Button label="Tambah kategori" onPress={add} />
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  time: { gap: 8 },
  text: { fontSize: 14, color: colors.text },
  stepperValue: {
    minWidth: 40,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.text,
  },
});
