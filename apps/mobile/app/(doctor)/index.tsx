import * as React from 'react';
import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Empty, Query, Row, Screen, SectionTitle, Status } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { api, type Branch, type ScheduleDay } from '@/lib/api';
import { addDays, formatDate, today } from '@/lib/format';
import { useLink } from '@/lib/session';

export default function Schedule() {
  const { clinicId } = useLink();
  const [date, setDate] = React.useState(today());
  const [branchId, setBranch] = React.useState<number>();
  const [picker, setPicker] = React.useState(false);
  const branches = useQuery({ queryKey: [clinicId, 'doctor-branches'], queryFn: () => api<Branch[]>(`/d/${clinicId}/branches`) });
  const q = useQuery({
    queryKey: [clinicId, 'schedule', date, branchId],
    queryFn: () => api<ScheduleDay>(`/d/${clinicId}/schedule`, { query: { date, branchId } }),
  });

  return (
    <Screen onRefresh={q.refetch}>
      <View className="flex-row items-center gap-2">
        <Button variant="outline" size="icon" className="h-11 w-11" onPress={() => setDate(addDays(date, -1))} accessibilityLabel="Предыдущий день">
          <Icon name="chevron-back" />
        </Button>
        <Button variant="outline" className="h-11 flex-1" disabled={Platform.OS === 'web'} onPress={() => setPicker(!picker)}>
          <Text>{date === today() ? `Сегодня, ${formatDate(date).split(', ')[1]}` : formatDate(date)}</Text>
        </Button>
        <Button variant="outline" size="icon" className="h-11 w-11" onPress={() => setDate(addDays(date, 1))} accessibilityLabel="Следующий день">
          <Icon name="chevron-forward" />
        </Button>
      </View>
      {picker && (
        <DateTimePicker
          value={new Date(`${date}T12:00:00`)}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          locale="ru-RU"
          onChange={(e, d) => {
            setPicker(false);
            if (e.type === 'set' && d) setDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
          }}
        />
      )}
      {(branches.data?.length ?? 0) > 1 && (
        <View className="flex-row flex-wrap gap-2">
          {[{ id: undefined, name: 'Все филиалы' }, ...branches.data!].map((b) => (
            <Button key={b.name} size="sm" variant={b.id === branchId ? 'secondary' : 'ghost'} onPress={() => setBranch(b.id)}>
              <Text>{b.name}</Text>
            </Button>
          ))}
        </View>
      )}
      <Query q={q}>
        {(day) => (
          <View className="gap-3">
            <Text className="text-muted-foreground">
              {day.work.length ? day.work.map((w) => `${w.branchName}: ${w.from}–${w.to}`).join('\n') : 'Нет смены в этот день'}
            </Text>
            {day.appointments.length ? (
              <>
                <SectionTitle>{`Пациенты: ${day.appointments.filter((a) => a.active).length}`}</SectionTitle>
                {day.appointments.map((a) => (
                  <Row
                    key={a.id}
                    title={`${a.timeFrom} · ${a.patientName ?? 'Пациент'}`}
                    subtitle={`${a.services.map((s) => s.name).join(', ')} · ${a.branchName}`}
                    right={<Status a={a} />}
                    onPress={() => router.push({ pathname: '/patient/[id]', params: { id: a.patientId, appointmentId: a.id } })}
                  />
                ))}
              </>
            ) : (
              <Empty text="На этот день записей нет." />
            )}
          </View>
        )}
      </Query>
    </Screen>
  );
}
