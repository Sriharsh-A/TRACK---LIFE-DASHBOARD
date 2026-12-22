import { StyleSheet, View } from 'react-native';
import { AppText, Card, spacing } from '@/ui';

/** Shown on Home only when the database cannot be reached. */
export function ConnectionNotice({ verified, error }: { verified: boolean; error: string | null }) {
  return (
    <Card>
      <View style={styles.gap}>
        <AppText variant="heading" tone="warning">{verified ? 'Database unreachable' : 'Not connected'}</AppText>
        <AppText tone="secondary">
          {verified
            ? `${error ?? 'Unknown problem'}. Anything you enter is still saved on this phone.`
            : 'TRACK is showing what is saved on this phone. It reconnects by itself when the internet is back.'}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.sm } });
