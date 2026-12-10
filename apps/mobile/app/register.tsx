import * as React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Query, Row, Screen, SectionTitle } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { api, type ClinicInfo, type Me } from '@/lib/api';
import { notify } from '@/lib/confirm';
import { parseIin } from '@/lib/iin';
import { useSession } from '@/lib/session';

/** Первая запись в клинику: карточка создаётся в MyDoc по ИИН и подтверждённому номеру телефона. */
export default function Register() {
  const { update, choose } = useSession();
  const [clinicId, setClinic] = React.useState<string>();
  const [branchId, setBranch] = React.useState<number>();
  const [fio, setFio] = React.useState('');
  const [iin, setIin] = React.useState('');
  const parsed = parseIin(iin);
  const q = useQuery({ queryKey: ['clinics'], queryFn: () => api<ClinicInfo[]>('/me/clinics') });
  const save = useMutation({
    mutationFn: () => api<Me>('/me/register', { method: 'POST', body: { clinicId, branchId, fio, iin, ...parsed } }),
    onSuccess: async (me) => {
      await update(me);
      choose(me.links.find((l) => l.clinicId === clinicId && l.role === 'patient')!);
      router.dismissAll();
      router.replace('/(patient)');
      router.push('/book');
    },
    onError: (e) => notify('Не удалось создать карту', e.message),
  });

  return (
    <Screen>
      <Text className="text-muted-foreground">Заполните данные один раз — клиника заведёт вам медицинскую карту.</Text>
      <Query q={q}>
        {(list) => (
          <View className="gap-3">
            <SectionTitle>Клиника</SectionTitle>
            {list.map((c) => (
              <Row key={c.id} title={c.name} selected={c.id === clinicId} onPress={() => (setClinic(c.id), setBranch(c.branches.length === 1 ? c.branches[0].id : undefined))} />
            ))}
            {(list.find((c) => c.id === clinicId)?.branches.length ?? 0) > 1 && (
              <>
                <SectionTitle>Филиал</SectionTitle>
                {list.find((c) => c.id === clinicId)!.branches.map((b) => (
                  <Row key={b.id} title={b.name} selected={b.id === branchId} onPress={() => setBranch(b.id)} />
                ))}
              </>
            )}
          </View>
        )}
      </Query>
      <View className="gap-2">
        <Label nativeID="fio">ФИО</Label>
        <Input aria-labelledby="fio" value={fio} onChangeText={setFio} autoComplete="name" placeholder="Фамилия Имя Отчество" />
      </View>
      <View className="gap-2">
        <Label nativeID="iin">ИИН</Label>
        <Input aria-labelledby="iin" value={iin} onChangeText={(v) => setIin(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={12} />
        {iin.length === 12 && !parsed && <Text className="text-destructive text-sm">Проверьте ИИН</Text>}
      </View>
      <Button size="lg" disabled={!branchId || !parsed || fio.trim().length < 5 || save.isPending} onPress={() => save.mutate()}>
        <Text>{save.isPending ? 'Создаём карту…' : 'Продолжить к записи'}</Text>
      </Button>
    </Screen>
  );
}
