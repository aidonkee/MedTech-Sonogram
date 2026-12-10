import { Tabs } from 'expo-router';
import { tab } from '@/components/tab';

export default function DoctorTabs() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={tab('Расписание', 'calendar')} />
      <Tabs.Screen name="patients" options={tab('Пациенты', 'people')} />
      <Tabs.Screen name="notifications" options={tab('Уведомления', 'notifications')} />
      <Tabs.Screen name="profile" options={tab('Профиль', 'person-circle')} />
    </Tabs>
  );
}
