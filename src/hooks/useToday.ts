import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { todayKey, type DateKey } from '../lib/date';

/** Tanggal hari ini; ikut berubah saat lewat tengah malam atau jam ponsel diubah. */
export function useToday(): DateKey {
  const [today, setToday] = useState(todayKey);

  useEffect(() => {
    const check = () => setToday(todayKey());
    const timer = setInterval(check, 10_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  return today;
}
