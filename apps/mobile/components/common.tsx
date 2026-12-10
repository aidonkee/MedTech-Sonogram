import * as React from 'react';
import { Pressable, RefreshControl, ScrollView, View, type ScrollViewProps } from 'react-native';
import type { UseQueryResult } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** Прокручиваемый экран с pull-to-refresh. */
export function Screen({ onRefresh, className, children, ...props }: ScrollViewProps & { onRefresh?: () => Promise<unknown> }) {
  const [refreshing, setRefreshing] = React.useState(false);
  const refresh = onRefresh && (() => {
    setRefreshing(true);
    onRefresh().finally(() => setRefreshing(false));
  });
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={refresh && <RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      contentContainerClassName={cn('gap-3 p-4 pb-10', className)}
      {...props}>
      {children}
    </ScrollView>
  );
}

export function Empty({ text, action, onPress }: { text: string; action?: string; onPress?: () => void }) {
  return (
    <View className="items-center gap-4 py-16">
      <Text className="text-muted-foreground text-center">{text}</Text>
      {action && <Button onPress={onPress}><Text>{action}</Text></Button>}
    </View>
  );
}

/** Три состояния экрана с данными: загрузка, ошибка, данные. Пустой список обрабатывает сам экран. */
export function Query<T>({ q, children }: { q: UseQueryResult<T>; children: (data: T) => React.ReactNode }) {
  if (q.isPending) return <View className="gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}</View>;
  if (q.isError)
    return (
      <View className="items-center gap-4 py-16">
        <Text className="text-muted-foreground text-center">{q.error.message}</Text>
        <Button variant="outline" onPress={() => q.refetch()}><Text>Повторить</Text></Button>
      </View>
    );
  return <>{children(q.data)}</>;
}

/** Строка списка: заголовок, подпись, справа значение или стрелка. */
export function Row({ title, subtitle, right, icon, onPress, selected }: {
  title: string; subtitle?: string; right?: React.ReactNode; icon?: IconName; onPress?: () => void; selected?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className={cn('bg-card border-border min-h-14 flex-row items-center gap-3 rounded-lg border px-4 py-3 active:opacity-70', selected && 'border-primary')}>
      {icon && <Icon name={icon} size={22} className="text-muted-foreground" />}
      <View className="flex-1 gap-0.5">
        <Text className="font-medium">{title}</Text>
        {!!subtitle && <Text className="text-muted-foreground text-sm">{subtitle}</Text>}
      </View>
      {right ?? (onPress && <Icon name={selected ? 'checkmark' : 'chevron-forward'} className={selected ? 'text-primary' : 'text-muted-foreground'} />)}
    </Pressable>
  );
}

export const SectionTitle = ({ children }: { children: string }) => (
  <Text className="text-muted-foreground mt-2 text-xs font-medium uppercase">{children}</Text>
);

/** Бейдж статуса записи: нейтральный, без кислотных цветов. */
export function Status({ a }: { a: { statusText: string; active: boolean; upcoming: boolean } }) {
  return (
    <Badge variant={!a.active ? 'outline' : a.upcoming ? 'default' : 'secondary'}>
      <Text>{a.statusText}</Text>
    </Badge>
  );
}
