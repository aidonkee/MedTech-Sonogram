import { ActivityIndicator, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Empty } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/session';

/** Точка входа: направляет во вход, в кабинет пациента или врача. */
export default function Index() {
  const { ready, offline, retry, me, link, refresh, signOut } = useSession();
  if (!ready) return <View className="flex-1 items-center justify-center"><ActivityIndicator /></View>;
  if (offline) return <View className="flex-1 justify-center p-6"><Empty text="Нет связи с сервером. Проверьте интернет." action="Повторить" onPress={retry} /></View>;
  if (!me) return <Redirect href="/login" />;
  if (link) return <Redirect href={link.role === 'doctor' ? '/(doctor)' : '/(patient)'} />;
  return (
    <View className="flex-1 justify-center p-6">
      <Empty text="Мы не нашли вашу карту по этому номеру. Если вы новый пациент, заведите карту и запишитесь на приём." action="Записаться впервые" onPress={() => router.push('/register')} />
      <Button variant="ghost" onPress={refresh}><Text>Проверить снова</Text></Button>
      <Button variant="ghost" onPress={signOut}><Text>Выйти</Text></Button>
    </View>
  );
}
