import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Empty } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/session';

/** Точка входа: направляет во вход, в кабинет пациента или врача. */
export default function Index() {
  const { ready, me, link, refresh, signOut } = useSession();
  if (!ready) return <View className="flex-1 items-center justify-center"><ActivityIndicator /></View>;
  if (!me) return <Redirect href="/login" />;
  if (link) return <Redirect href={link.role === 'doctor' ? '/(doctor)' : '/(patient)'} />;
  return (
    <View className="flex-1 justify-center p-6">
      <Empty text="Мы не нашли вашу карту в подключённых клиниках. Если вы записывались по другому номеру, войдите с ним или обратитесь в регистратуру." action="Проверить снова" onPress={refresh} />
      <Button variant="ghost" onPress={signOut}><Text>Выйти</Text></Button>
    </View>
  );
}
