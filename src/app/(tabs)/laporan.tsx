import { useState } from 'react';
import { ScreenScroll } from '../../components/ScreenScroll';
import { Button, Card, Heading, Muted } from '../../components/ui';
import { useDatabase, useQuery } from '../../db/DataProvider';
import { listMonths } from '../../db/repo';
import { useToday } from '../../hooks/useToday';
import { formatMonth, monthOf, type MonthKey } from '../../lib/date';
import { reportAvailability } from '../../lib/report';
import { saveMonthlyReport } from '../../services/report';
import { announceSaved, announceSaveError } from '../../services/saveFile';

export default function ReportsScreen() {
  const today = useToday();
  const current = monthOf(today);
  const { db } = useDatabase();
  const [busy, setBusy] = useState<MonthKey | null>(null);
  const months = useQuery(listMonths, []);

  async function download(month: MonthKey) {
    setBusy(month);
    try {
      announceSaved('Laporan tersimpan', await saveMonthlyReport(db, month));
    } catch (error) {
      announceSaveError(error);
    } finally {
      setBusy(null);
    }
  }

  if (!months) return null;
  const rows = months.some((m) => m.month === current)
    ? months
    : [{ month: current, count: 0 }, ...months].sort((a, b) => b.month.localeCompare(a.month));

  return (
    <ScreenScroll>
      {rows.map(({ month, count }) => {
        const availability = reportAvailability(month, today, count);
        return (
          <Card key={month}>
            <Heading>{formatMonth(month)}</Heading>
            <Muted>{count} transaksi</Muted>
            {!availability.available ? <Muted>{availability.reason}</Muted> : null}
            <Button
              label={busy === month ? 'Membuat PDF…' : 'Unduh PDF'}
              disabled={!availability.available || busy !== null}
              onPress={() => download(month)}
            />
          </Card>
        );
      })}
    </ScreenScroll>
  );
}
