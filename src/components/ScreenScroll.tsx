import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

/**
 * ScrollView untuk layar tab. Bila isinya memendek saat layar sedang tertutup (mis. setelah
 * memulihkan cadangan dari Pengaturan), Android bisa mempertahankan posisi gulir lama sehingga
 * layar tampak kosong. Posisinya dijepit ulang di sini.
 */
export function ScreenScroll({ children }: { children: ReactNode }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const viewHeight = useRef(0);
  const contentHeight = useRef(0);

  const clamp = useCallback(() => {
    const max = Math.max(0, contentHeight.current - viewHeight.current);
    if (offset.current > max) ref.current?.scrollTo({ y: max, animated: false });
  }, []);

  useFocusEffect(clamp);

  return (
    <ScrollView
      ref={ref}
      contentContainerStyle={styles.content}
      scrollEventThrottle={16}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y;
      }}
      onLayout={(event) => {
        viewHeight.current = event.nativeEvent.layout.height;
      }}
      onContentSizeChange={(_width, height) => {
        contentHeight.current = height;
        clamp();
      }}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
});
