import { Tabs } from 'expo-router';
import { tab } from '@/components/tab';

export default function PatientTabs() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={tab('Записи', 'calendar')} />
      <Tabs.Screen name="records" options={tab('Медкарта', 'document-text')} />
      <Tabs.Screen name="payments" options={tab('Оплаты', 'card')} />
      <Tabs.Screen name="notifications" options={tab('Уведомления', 'notifications')} />
      <Tabs.Screen name="profile" options={tab('Профиль', 'person-circle')} />
    </Tabs>
  );
}
