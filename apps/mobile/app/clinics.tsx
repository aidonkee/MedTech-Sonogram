import { router } from 'expo-router';
import { Row, Screen } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/session';

/** Переключение клиники и роли: у одного номера может быть карта в нескольких клиниках и кабинет врача. */
export default function Clinics() {
  const { me, link, choose } = useSession();
  return (
    <Screen>
      <Text className="text-muted-foreground">Данные каждой клиники хранятся отдельно.</Text>
      {me?.links.map((l) => (
        <Row
          key={l.clinicId + l.role}
          icon={l.role === 'doctor' ? 'medkit-outline' : 'person-outline'}
          title={l.clinicName}
          subtitle={l.role === 'doctor' ? 'Кабинет врача' : 'Кабинет пациента'}
          selected={l.clinicId === link?.clinicId && l.role === link?.role}
          onPress={() => {
            choose(l);
            router.dismissAll();
            router.replace('/');
          }}
        />
      ))}
      <Button variant="ghost" onPress={() => router.push('/register')}>
        <Text>Записаться в другую клинику</Text>
      </Button>
    </Screen>
  );
}
