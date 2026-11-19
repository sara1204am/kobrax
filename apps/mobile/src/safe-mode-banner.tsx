import { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getSafeMode, safeModeMessage, subscribeSafeMode } from './safe-mode';
import { COLORS } from './theme';

/** Aviso de modo seguro de la base local (P0-A). No renderiza nada cuando todo está normal. */
export function SafeModeBanner() {
  const reason = useSyncExternalStore(subscribeSafeMode, getSafeMode, getSafeMode);
  if (!reason) return null;
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.text}>{safeModeMessage(reason)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: COLORS.danger, paddingHorizontal: 16, paddingVertical: 10 },
  text: { color: '#FFFFFF', fontSize: 13, lineHeight: 18 },
});
