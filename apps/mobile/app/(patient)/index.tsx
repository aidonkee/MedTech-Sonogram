import { View } from 'react-native';
import { router } from 'expo-router';
import { Empty, Query, Row, Screen, SectionTitle, Status } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Appointment } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useAppointments } from '@/lib/queries';

const item = (a: Appointment) => (
  <Row
    key={a.id}
    title={formatDate(a.date, a.timeFrom)}
    subtitle={`${a.services.map((s) => s.name).join(', ')}\n${a.doctorName} · ${a.branchName}`}
    right={<Status a={a} />}
    onPress={() => router.push(`/appointment/${a.id}`)}
  />
);

export default function Appointments() {
  const q = useAppointments();
  return (
    <Screen onRefresh={q.refetch}>
      <Button size="lg" onPress={() => router.push('/book')}>
        <Text>Записаться</Text>
      </Button>
      <Query q={q}>
        {(list) => {
          const next = list.filter((a) => a.upcoming && a.active).sort((a, b) => (a.date + a.timeFrom).localeCompare(b.date + b.timeFrom));
          const past = list.filter((a) => !(a.upcoming && a.active));
          if (!list.length) return <Empty text="У вас пока нет записей. Выберите врача и удобное время." />;
          return (
            <View className="gap-3">
              <SectionTitle>Предстоящие</SectionTitle>
              {next.length ? next.map(item) : <Text className="text-muted-foreground">Нет предстоящих записей</Text>}
              {!!past.length && <SectionTitle>История</SectionTitle>}
              {past.map(item)}
            </View>
          );
        }}
      </Query>
    </Screen>
  );
}
