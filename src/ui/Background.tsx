import { StyleSheet, View } from 'react-native';
import { colors } from './theme';

/** Plain black. Depth comes from the surfaces on top of it. */
export function Background() {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} pointerEvents="none" />;
}
