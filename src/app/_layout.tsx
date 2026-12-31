import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SplashOverlay } from '../components/SplashOverlay';
import { DataProvider } from '../db/DataProvider';
import { DATABASE_NAME, migrate } from '../db/schema';
import { colors } from '../theme';

// Tahan splash bawaan sampai SplashOverlay tampil.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [splash, setSplash] = useState(true);
  const hideSplash = useCallback(() => setSplash(false), []);

  return (
    <View style={styles.root}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrate}>
        <DataProvider>
          <Stack
            screenOptions={{
              headerTintColor: colors.text,
              headerStyle: { backgroundColor: colors.surface },
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="catat" options={{ presentation: 'modal', title: 'Catat' }} />
            <Stack.Screen name="pengaturan" options={{ title: 'Pengaturan' }} />
          </Stack>
        </DataProvider>
      </SQLiteProvider>
      {splash ? <SplashOverlay onDone={hideSplash} /> : null}
      <StatusBar style={splash ? 'light' : 'dark'} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
