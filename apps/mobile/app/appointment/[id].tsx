import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Empty, Query, Row, Screen, Status } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { formatDate, money } from '@/lib/format';
import { useAppointments } from '@/lib/queries';
import { useLink } from '@/lib/session';
import { confirm, notify } from '@/lib/confirm';

export default function AppointmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { clinicId } = useLink();
  const qc = useQueryClient();
  const q = useAppointments();
  const cancel = useMutation({
    mutationFn: () => api(`/p/${clinicId}/appointments/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [clinicId] });
      router.back();
    },
    onError: (e) => notify('Не удалось отменить', e.message),
  });
  const confirmCancel = () => confirm('Отменить запись?', 'Время освободится для других пациентов.', 'Отменить запись', () => cancel.mutate());

  return (
    <Screen onRefresh={q.refetch}>
      <Query q={q}>
        {(list) => {
          const a = list.find((x) => x.id === +id);
          if (!a) return <Empty text="Запись не найдена" />;
          const canChange = a.upcoming && a.active;
          return (
            <View className="gap-3">
              <Text variant="h3">{formatDate(a.date, a.timeFrom)}</Text>
              <Status a={a} />
              <Row icon="medkit-outline" title={a.services.map((s) => s.name).join(', ')} subtitle={a.cost ? money(a.cost) : undefined} />
              <Row icon="person-outline" title={a.doctorName} subtitle="Врач" />
              <Row icon="location-outline" title={a.branchName} subtitle={`Приём до ${a.timeTo}`} />
              {canChange && (
                <>
                  <Button
                    size="lg"
                    variant="outline"
                    onPress={() =>
                      router.push({
                        pathname: '/book',
                        params: { reschedule: a.id, branchId: a.branchId, serviceId: a.services[0]?.id, staffId: a.doctorId },
                      })
                    }>
                    <Text>Перенести</Text>
                  </Button>
                  <Button size="lg" variant="ghost" disabled={cancel.isPending} onPress={confirmCancel}>
                    <Text className="text-destructive">{cancel.isPending ? 'Отменяем…' : 'Отменить запись'}</Text>
                  </Button>
                </>
              )}
            </View>
          );
        }}
      </Query>
    </Screen>
  );
}
