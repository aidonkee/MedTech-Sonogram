import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Query, Row, Screen, SectionTitle, Status } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { formatDate, formatDay, formatPhone } from '@/lib/format';
import { usePatientCard } from '@/lib/queries';

/** Карточка пациента для врача: данные, протокол к текущему приёму, история визитов и заключений. */
export default function PatientScreen() {
  const { id, appointmentId } = useLocalSearchParams<{ id: string; appointmentId?: string }>();
  const q = usePatientCard(+id);
  return (
    <Screen onRefresh={q.refetch}>
      <Query q={q}>
        {(p) => (
          <View className="gap-3">
            <Stack.Screen options={{ title: p.fio.split(' ').slice(0, 2).join(' ') }} />
            <Text variant="h3">{p.fio}</Text>
            <Text className="text-muted-foreground">
              {[p.dob && `${formatDay(p.dob)} г. р.`, p.sex === 1 ? 'муж.' : p.sex === 2 ? 'жен.' : '', formatPhone(p.phone), p.iin && `ИИН ${p.iin}`].filter(Boolean).join(' · ')}
            </Text>
            <Button size="lg" onPress={() => router.push({ pathname: '/protocol', params: { patientId: p.id, appointmentId } })}>
              <Text>Заполнить протокол</Text>
            </Button>

            <SectionTitle>Заключения</SectionTitle>
            {p.records.length ? (
              p.records.map((r) => (
                <Card key={r.id}>
                  <CardHeader className="gap-1">
                    <View className="flex-row items-center justify-between gap-2">
                      <CardTitle className="flex-1">{r.title}</CardTitle>
                      {r.pending && <Badge variant="secondary"><Text>Не отправлен в MyDoc</Text></Badge>}
                    </View>
                    <Text className="text-muted-foreground text-sm">{`${formatDate(r.date)} · ${r.doctorName}`}</Text>
                  </CardHeader>
                  <CardContent className="gap-2">
                    {r.sections.map((s) => (
                      <Text key={s.title} selectable>
                        <Text className="font-medium">{`${s.title}: `}</Text>
                        {s.text}
                      </Text>
                    ))}
                    {r.source === 'app' && (
                      <Button variant="outline" size="sm" className="self-start" onPress={() => router.push({ pathname: '/protocol', params: { patientId: p.id, id: r.id.replace('app-', '') } })}>
                        <Text>Изменить</Text>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <Text className="text-muted-foreground">Заключений пока нет</Text>
            )}

            <SectionTitle>Визиты</SectionTitle>
            {p.appointments.map((a) => (
              <Row key={a.id} title={formatDate(a.date, a.timeFrom)} subtitle={`${a.services.map((s) => s.name).join(', ')} · ${a.doctorName}`} right={<Status a={a} />} />
            ))}
          </View>
        )}
      </Query>
    </Screen>
  );
}
