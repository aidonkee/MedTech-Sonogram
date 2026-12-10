import { View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Empty, Query, Screen } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { formatDate } from '@/lib/format';
import { useRecords } from '@/lib/queries';

export default function Record() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useRecords();
  return (
    <Screen onRefresh={q.refetch}>
      <Query q={q}>
        {(list) => {
          const r = list.find((x) => x.id === id);
          if (!r) return <Empty text="Заключение не найдено" />;
          return (
            <>
              <Stack.Screen options={{ title: r.title }} />
              <Text className="text-muted-foreground">{`${formatDate(r.date)} · ${r.doctorName} · ${r.branchName}`}</Text>
              {r.pending && (
                <Badge variant="secondary" className="self-start"><Text>Врач ещё оформляет заключение</Text></Badge>
              )}
              {r.sections.map((s) => (
                <Card key={s.title}>
                  <CardHeader><CardTitle>{s.title}</CardTitle></CardHeader>
                  <CardContent><Text selectable>{s.text}</Text></CardContent>
                </Card>
              ))}
              <View />
            </>
          );
        }}
      </Query>
    </Screen>
  );
}
