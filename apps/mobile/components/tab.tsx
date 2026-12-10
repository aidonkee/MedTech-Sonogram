import type { ColorValue } from 'react-native';
import { Icon, type IconName } from '@/components/ui/icon';

/** Опции нижней вкладки: заголовок и иконка Ionicons (заполненная, когда вкладка активна). */
export const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Icon name={(focused ? icon : `${icon}-outline`) as IconName} color={color as string} size={24} />
  ),
});
