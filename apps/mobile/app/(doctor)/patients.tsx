import * as React from 'react';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Empty, Query, Row, Screen } from '@/components/common';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { api, type PatientProfile } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { useLink } from '@/lib/session';

export default function Patients() {
  const { clinicId } = useLink();
  const [text, setText] = React.useState('');
  const [q, setQ] = React.useState('');
  // Ищем после паузы в наборе: лимит MyDoc — 1 запрос в 2 секунды.
  React.useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 600);
    return () => clearTimeout(t);
  }, [text]);
  const found = useQuery({
    queryKey: [clinicId, 'search', q],
    queryFn: () => api<PatientProfile[]>(`/d/${clinicId}/patients`, { query: { q } }),
    enabled: q.length >= 2,
  });

  return (
    <Screen>
      <Input value={text} onChangeText={setText} placeholder="ФИО, телефон или ИИН" autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />
      {q.length < 2 ? (
        <Text className="text-muted-foreground">Видны пациенты ваших филиалов и те, кто записан к вам.</Text>
      ) : (
        <Query q={found}>
          {(list) =>
            list.length ? (
              list.map((p) => (
                <Row
                  key={p.id}
                  icon="person-outline"
                  title={p.fio}
                  subtitle={`${p.dob ? formatDay(p.dob) : ''} · ${p.branchName}`}
                  onPress={() => router.push(`/patient/${p.id}`)}
                />
              ))
            ) : (
              <Empty text="Никого не нашли. Проверьте написание или поищите по номеру телефона." />
            )
          }
        </Query>
      )}
    </Screen>
  );
}
