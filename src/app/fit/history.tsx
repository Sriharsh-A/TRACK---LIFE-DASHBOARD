import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Background, IconButton, Row, spacing } from '@/ui';
import { shortDate } from '@/features/fitness/domain/dates';
import { clock, elapsedSeconds } from '@/features/fitness/domain/session';
import { useFitness } from '@/features/fitness/useFitness';

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const { workouts } = useFitness();
  const done = useMemo(() => workouts.filter((w) => w.status === 'completed' && w.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!)), [workouts]);
  return (
    <View style={styles.flex}>
    <Background />
    <FlatList
      data={done}
      keyExtractor={(w) => w.id}
      contentContainerStyle={{ paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl, paddingHorizontal: spacing.lg }}
      ListHeaderComponent={
        <View style={styles.head}>
          <IconButton icon="back" label="Go back" onPress={() => router.back()} style={styles.back} />
          <AppText variant="display" accessibilityRole="header">History</AppText>
        </View>
      }
      ListEmptyComponent={<AppText tone="secondary">No finished workouts yet. Your first one will appear here.</AppText>}
      renderItem={({ item }) => (
        <Row
          label={item.title}
          detail={`${shortDate(item.planned_for ?? item.completed_at!.slice(0, 10))} · ${clock(elapsedSeconds(item, 0))}`}
          value="View"
          onPress={() => router.push({ pathname: '/fit/summary', params: { id: item.id } })}
        />
      )}
    />
    </View>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, head: { gap: spacing.md, marginBottom: spacing.lg }, back: { marginLeft: -spacing.sm } });
