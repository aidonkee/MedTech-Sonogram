import { Linking } from 'react-native';
import { Empty, Query, Row, Screen } from '@/components/common';
import { Text } from '@/components/ui/text';
import { formatDate, money } from '@/lib/format';
import { usePayments } from '@/lib/queries';

export default function Payments() {
  const q = usePayments();
  return (
    <Screen onRefresh={q.refetch}>
      <Text className="text-muted-foreground text-sm">Оплата проходит в клинике. Здесь видны все платежи и чеки.</Text>
      <Query q={q}>
        {(list) =>
          list.length ? (
            list.map((p) => (
              <Row
                key={p.id}
                icon={p.kind === 'Возврат' ? 'return-down-back-outline' : 'receipt-outline'}
                title={`${p.kind === 'Возврат' ? '−' : ''}${money(p.amount)}`}
                subtitle={`${formatDate(p.date)} · ${p.checkUrl ? 'Открыть чек' : p.kind}`}
                onPress={p.checkUrl ? () => Linking.openURL(p.checkUrl!) : undefined}
              />
            ))
          ) : (
            <Empty text="Платежей пока нет." />
          )
        }
      </Query>
    </Screen>
  );
}
