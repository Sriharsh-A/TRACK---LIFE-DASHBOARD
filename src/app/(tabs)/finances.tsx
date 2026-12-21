import { Screen } from '@/ui';
import { NotBuiltYet } from '@/features/shared/NotBuiltYet';

export default function FinancesScreen() {
  return (
    <Screen eyebrow="INR" title="Finances">
      <NotBuiltYet
        phase={4}
        items={[
          'Quick manual entry of income and expenses',
          'CSV / XLSX statement import with preview, duplicate detection and confirmation',
          'Budgets, categories and spending rules',
          'Monthly dashboard and trends',
        ]}
      />
    </Screen>
  );
}
