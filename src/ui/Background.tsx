import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { gradients } from './theme';

/** Deep navy-to-black backdrop with a soft electric glow at the top. */
export function Background() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={gradients.background} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={['rgba(40,123,255,0.16)', 'rgba(40,123,255,0)']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.6, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
