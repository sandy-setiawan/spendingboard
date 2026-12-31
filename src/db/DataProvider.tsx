import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type DependencyList,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';
import type { Db } from './types';

const RevisionContext = createContext({ revision: 0, changed: () => {} });

export function DataProvider({ children }: { children: ReactNode }) {
  const [revision, setRevision] = useState(0);
  const changed = useCallback(() => setRevision((value) => value + 1), []);
  return (
    <RevisionContext.Provider value={{ revision, changed }}>{children}</RevisionContext.Provider>
  );
}

/** Database dan fungsi `changed()` yang membuat semua layar memuat ulang data. */
export function useDatabase() {
  const db: Db = useSQLiteContext();
  const { revision, changed } = useContext(RevisionContext);
  return { db, revision, changed };
}

/** Memuat data dan mengulanginya setiap kali data berubah. */
export function useQuery<T>(load: (db: Db) => Promise<T>, deps: DependencyList): T | undefined {
  const { db, revision } = useDatabase();
  const [data, setData] = useState<T>();

  useEffect(() => {
    let active = true;
    load(db)
      .then((result) => {
        if (active) setData(() => result);
      })
      .catch((error: Error) => Alert.alert('Gagal memuat data', error.message));
    return () => {
      active = false;
    };
    // `load` sengaja tidak jadi dependensi; pemanggil menyebutkannya lewat `deps`.
  }, [db, revision, ...deps]);

  return data;
}
