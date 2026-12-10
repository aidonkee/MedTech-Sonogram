import * as React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { Query, Row, Screen, SectionTitle } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { confirm, notify } from '@/lib/confirm';
import { formatDay, formatPhone } from '@/lib/format';
import { useProfile } from '@/lib/queries';
import { useLink, useSession } from '@/lib/session';

function PatientData() {
  const q = useProfile();
  return (
    <Query q={q}>
      {(p) => (
        <View className="gap-3">
          <Row icon="person-outline" title={p.fio} subtitle={`Дата рождения: ${p.dob ? formatDay(p.dob) : '—'}`} />
          <Row icon="card-outline" title={p.iin || '—'} subtitle="ИИН" />
          <Row icon="business-outline" title={p.branchName} subtitle="Филиал прикрепления" />
        </View>
      )}
    </Query>
  );
}

export default function Profile() {
  const { me, signOut } = useSession();
  const link = useLink();
  const [password, setPassword] = React.useState('');
  const save = useMutation({
    mutationFn: () => api('/me/password', { method: 'POST', body: { password } }),
    onSuccess: () => (setPassword(''), notify('Пароль сохранён')),
    onError: (e) => notify('Не удалось сохранить', e.message),
  });

  return (
    <Screen>
      <SectionTitle>Клиника</SectionTitle>
      <Row
        icon="medical-outline"
        title={link.clinicName}
        subtitle={link.role === 'doctor' ? 'Кабинет врача' : 'Кабинет пациента'}
        onPress={me!.links.length > 1 ? () => router.push('/clinics') : undefined}
      />
      {link.role === 'patient' && (
        <>
          <SectionTitle>Мои данные</SectionTitle>
          <PatientData />
        </>
      )}
      <SectionTitle>Вход</SectionTitle>
      <Row icon="call-outline" title={formatPhone(me!.phone)} subtitle="Номер телефона" />
      <Input value={password} onChangeText={setPassword} secureTextEntry placeholder={me!.hasPassword ? 'Новый пароль' : 'Придумайте пароль'} autoComplete="new-password" />
      {password.length > 0 && (
        <Button variant="outline" disabled={save.isPending} onPress={() => save.mutate()}>
          <Text>Сохранить пароль</Text>
        </Button>
      )}
      <Button variant="ghost" className="mt-4" onPress={() => confirm('Выйти из аккаунта?', '', 'Выйти', () => signOut().then(() => router.replace('/login')))}>
        <Text className="text-destructive">Выйти</Text>
      </Button>
    </Screen>
  );
}
