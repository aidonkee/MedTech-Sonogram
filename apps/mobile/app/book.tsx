import * as React from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Empty, Query, Row, Screen, SectionTitle } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api, newKey, type Branch, type BookingService, type Slots, type Staff } from '@/lib/api';
import { notify } from '@/lib/confirm';
import { formatDate, money } from '@/lib/format';
import { useLink } from '@/lib/session';

const num = (v?: string) => (v ? +v : undefined);

/** Запись и перенос: филиал → услуга → врач → дата → время. Перенос открывается с заполненными шагами. */
export default function Book() {
  const params = useLocalSearchParams<{ reschedule?: string; branchId?: string; serviceId?: string; staffId?: string }>();
  const { clinicId } = useLink();
  const qc = useQueryClient();
  const key = React.useRef(newKey()).current;
  const [branchId, setBranch] = React.useState(num(params.branchId));
  const [serviceId, setService] = React.useState(num(params.serviceId));
  const [staffId, setStaff] = React.useState(num(params.staffId));
  const [date, setDate] = React.useState<string>();
  const [time, setTime] = React.useState<string>();
  const p = `/p/${clinicId}`;

  const branches = useQuery({ queryKey: [clinicId, 'branches'], queryFn: () => api<Branch[]>(`${p}/branches`) });
  const services = useQuery({
    queryKey: [clinicId, 'services', branchId],
    queryFn: () => api<BookingService[]>(`${p}/booking/services`, { query: { branchId } }),
    enabled: !!branchId,
  });
  const staff = useQuery({
    queryKey: [clinicId, 'staff', branchId, serviceId],
    queryFn: () => api<Staff[]>(`${p}/booking/staff`, { query: { branchId, serviceId } }),
    enabled: !!serviceId,
  });
  const slots = useQuery({
    queryKey: [clinicId, 'slots', branchId, serviceId, staffId, date],
    queryFn: () => api<Slots>(`${p}/booking/slots`, { query: { branchId, serviceId, staffId, date } }),
    enabled: !!staffId,
  });

  // Один филиал — выбираем сразу, без лишнего шага.
  React.useEffect(() => {
    if (!branchId && branches.data?.length === 1) setBranch(branches.data[0].id);
  }, [branches.data]);

  const save = useMutation({
    mutationFn: () =>
      params.reschedule
        ? api(`${p}/appointments/${params.reschedule}`, { method: 'PATCH', body: { date: slots.data?.date, time, staffId } })
        : api(`${p}/appointments`, { method: 'POST', body: { branchId, serviceId, staffId, date: slots.data?.date, time }, idempotencyKey: key }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [clinicId] });
      notify(params.reschedule ? 'Запись перенесена' : 'Вы записаны', `${formatDate(slots.data!.date!, time)}. Мы напомним о приёме.`);
      router.dismissTo('/(patient)');
    },
    onError: (e) => {
      notify('Не удалось записаться', e.message);
      slots.refetch();
    },
  });

  const pick = <T,>(set: (v: T | undefined) => void, ...reset: ((v: undefined) => void)[]) => (v: T) => {
    set(v);
    reset.forEach((r) => r(undefined));
    setTime(undefined);
  };

  return (
    <Screen>
      {!params.reschedule && (
        <>
          <SectionTitle>Филиал</SectionTitle>
          <Query q={branches}>
            {(list) => list.map((b) => <Row key={b.id} title={b.name} selected={b.id === branchId} onPress={() => pick(setBranch, setService, setStaff, setDate)(b.id)} />)}
          </Query>
        </>
      )}
      {!!branchId && !params.reschedule && (
        <>
          <SectionTitle>Услуга</SectionTitle>
          <Query q={services}>
            {(list) =>
              list.length ? (
                list.map((s) => (
                  <Row
                    key={s.id}
                    title={s.name}
                    subtitle={[s.category, s.cost ? `от ${money(s.cost)}` : '', `${Math.round(s.duration / 60)} мин`].filter(Boolean).join(' · ')}
                    selected={s.id === serviceId}
                    onPress={() => pick(setService, setStaff, setDate)(s.id)}
                  />
                ))
              ) : (
                <Empty text="В этом филиале нет услуг для онлайн-записи. Позвоните в регистратуру." />
              )
            }
          </Query>
        </>
      )}
      {!!serviceId && (
        <>
          <SectionTitle>Врач</SectionTitle>
          <Query q={staff}>
            {(list) =>
              list.length ? (
                list.map((s) => (
                  <Row
                    key={s.id}
                    icon="person-outline"
                    title={s.name}
                    subtitle={[s.position, s.cost ? money(s.cost) : ''].filter(Boolean).join(' · ')}
                    selected={s.id === staffId}
                    onPress={() => pick(setStaff, setDate)(s.id)}
                  />
                ))
              ) : (
                <Empty text="Нет врачей для онлайн-записи на эту услугу." />
              )
            }
          </Query>
        </>
      )}
      {!!staffId && (
        <>
          <SectionTitle>Дата и время</SectionTitle>
          <Query q={slots}>
            {(s) =>
              !s.dates.length ? (
                <Empty text="Свободного времени в ближайшие дни нет. Выберите другого врача." />
              ) : (
                <View className="gap-3">
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                    {s.dates.map((d) => (
                      <Button key={d} className="h-11" variant={d === s.date ? 'default' : 'outline'} onPress={() => pick(setDate)(d)}>
                        <Text>{formatDate(d)}</Text>
                      </Button>
                    ))}
                  </ScrollView>
                  <View className="flex-row flex-wrap gap-2">
                    {s.times.map((t) => (
                      <Button key={t} className="h-11 w-[22%]" variant={t === time ? 'default' : 'outline'} onPress={() => setTime(t)}>
                        <Text>{t}</Text>
                      </Button>
                    ))}
                  </View>
                  {!s.times.length && <Text className="text-muted-foreground">На эту дату мест нет, выберите другую.</Text>}
                </View>
              )
            }
          </Query>
        </>
      )}
      {!!time && (
        <Button size="lg" className="mt-2" disabled={save.isPending} onPress={() => save.mutate()}>
          <Text>{save.isPending ? 'Записываем…' : params.reschedule ? `Перенести на ${time}` : `Записаться на ${time}`}</Text>
        </Button>
      )}
    </Screen>
  );
}
