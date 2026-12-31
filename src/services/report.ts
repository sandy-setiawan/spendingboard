import { File } from 'expo-file-system';
import * as Print from 'expo-print';
import { listTransactions } from '../db/repo';
import type { Db } from '../db/types';
import { firstDayOfMonth, lastDayOfMonth, todayKey, type MonthKey } from '../lib/date';
import { buildReportHtml, reportAvailability, reportFileName } from '../lib/report';
import { saveFile, type SaveOutcome } from './saveFile';

export async function saveMonthlyReport(db: Db, month: MonthKey): Promise<SaveOutcome> {
  const today = todayKey();
  const transactions = await listTransactions(db, firstDayOfMonth(month), lastDayOfMonth(month));
  const availability = reportAvailability(month, today, transactions.length);
  if (!availability.available) throw new Error(availability.reason);

  // A4 dalam satuan poin. Margin iPhone diatur di sini, margin Android lewat CSS.
  const { uri } = await Print.printToFileAsync({
    html: buildReportHtml(month, transactions, today),
    width: 595,
    height: 842,
    margins: { top: 40, right: 40, bottom: 40, left: 40 },
  });
  return saveFile(db, new File(uri), reportFileName(month), 'application/pdf', 'com.adobe.pdf');
}
