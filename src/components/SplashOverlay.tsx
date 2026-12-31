import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet } from 'react-native';
import { colors } from '../theme';

/** Lama splash setelah aplikasi termuat; ditambah waktu muat, totalnya sekitar 2–3 detik. */
const HOLD_MS = 1000;
const FADE_MS = 300;

/**
 * Lanjutan splash bawaan: latar dan ikon yang sama, supaya tidak terlihat berganti.
 * Dibuat sendiri karena lamanya harus pasti dan Expo Go tidak menampilkan splash bawaan kita.
 */
export function SplashOverlay({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(false);
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!shown) return;
    SplashScreen.hide();
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_MS,
      delay: HOLD_MS,
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => fade.stop();
  }, [shown, opacity, onDone]);

  return (
    <Animated.View style={[styles.screen, { opacity }]}>
      <Image
        source={require('../../assets/splash-icon.png')}
        style={styles.icon}
        fadeDuration={0}
        onLoadEnd={() => setShown(true)}
        accessibilityLabel="Spending Board"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Sama dengan `imageWidth` splash bawaan di app.json.
  icon: { width: 128, height: 128 },
});
