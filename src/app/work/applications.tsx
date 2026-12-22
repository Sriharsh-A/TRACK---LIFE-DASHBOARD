import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Button, Choice, Row, Screen, Section, Stat, TextField, spacing } from '@/ui';
import { addDays, shortDate, weekStart } from '@/features/fitness/domain/dates';
import { Links, WithCareer } from '@/features/career/components/parts';
import { ACTIVE, attention, funnel, STATUSES } from '@/features/career/domain/applications';
import { JOB_BOARDS } from '@/features/career/domain/readiness';
import type { Application, ApplicationStatus } from '@/features/career/domain/types';
import type { Career } from '@/features/career/useCareer';

type Filter = 'active' | 'closed' | ApplicationStatus;
const FILTERS: [Filter, string][] = [['active', 'Active'], ...STATUSES.filter(([s]) => ACTIVE.includes(s)), ['closed', 'Closed']];
const label = (s: ApplicationStatus) => STATUSES.find(([k]) => k === s)![1];
const open = (id: string) => router.push({ pathname: '/work/application', params: { id } });
const when = (a: Application) => a.applied_on ?? a.history[0]?.on ?? '';

export default function ApplicationsScreen() {
  return <WithCareer title="Applications">{(c) => <List c={c} />}</WithCareer>;
}

function List({ c: { data, today } }: { c: Career }) {
  const [filter, setFilter] = useState<Filter>('active');
  const [search, setSearch] = useState('');
  const { applications } = data;
  const f = funnel(applications);
  const start = weekStart(today);
  const sent = applications.filter((a) => a.applied_on && a.applied_on >= start && a.applied_on <= addDays(start, 6)).length;
  const soon = attention(data, today);
  const q = search.trim().toLowerCase();
  const list = applications
    .filter((a) => (filter === 'active' ? ACTIVE.includes(a.status) : filter === 'closed' ? !ACTIVE.includes(a.status) : a.status === filter))
    .filter((a) => `${a.company} ${a.role_title}`.toLowerCase().includes(q))
    .sort((a, b) => when(b).localeCompare(when(a)));
  return (
    <Screen back home="/career" title="Applications" footer={<Button size="large" label="Add a job" onPress={() => router.push('/work/application')} />}>
      <View style={styles.row}>
        <Stat label="Sent" value={String(f.sent)} note={`${sent} of ${data.profile.weekly_applications} this week`} />
        <Stat label="Answers" value={f.sent ? String(f.replied) : null} />
        <Stat label="Interviews" value={f.sent ? String(f.interviews) : null} />
      </View>
      {soon.length ? <Section title="Needs you"><View>{soon.map((x, i) => <Row key={x.key} label={x.title} detail={x.detail} value={x.on === today ? 'Today' : shortDate(x.on)} last={i === soon.length - 1} onPress={() => open(x.id)} />)}</View></Section> : null}
      <Section title="Jobs" note={applications.length ? `${applications.length} saved` : undefined}>
        {applications.length ? (
          <>
            <Choice options={FILTERS} value={filter} onChange={setFilter} />
            {applications.length > 8 ? <TextField label="Search" value={search} onChangeText={setSearch} /> : null}
            {list.length ? <View>{list.map((a, i) => <Row key={a.id} label={a.company} detail={`${a.role_title}${a.applied_on ? ` · ${shortDate(a.applied_on)}` : ''}`} value={label(a.status)} last={i === list.length - 1} onPress={() => open(a.id)} />)}</View> : <AppText tone="secondary">Nothing here.</AppText>}
          </>
        ) : <AppText tone="secondary">Save every job that interests you, even before you apply. Read five texts and you see which skills come up again and again.</AppText>}
      </Section>
      <Section title="Where to look">
        <Links keys={JOB_BOARDS} title="Government portals, free to use" />
        <AppText variant="caption" tone="secondary">Company career pages, LinkedIn and people you know matter too. An honest employer never asks you to pay for a job.</AppText>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.md } });
