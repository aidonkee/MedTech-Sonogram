import { Empty, Query, Row, Screen } from '@/components/common';
import { formatDate } from '@/lib/format';
import { useNotifications } from '@/lib/queries';

export default function Notifications() {
  const q = useNotifications();
  return (
    <Screen onRefresh={q.refetch}>
      <Query q={q}>
        {(list) =>
          list.length ? (
            list.map((n) => <Row key={n.id} icon="notifications-outline" title={n.text} subtitle={formatDate(n.date)} />)
          ) : (
            <Empty text="Новых уведомлений нет. Здесь появятся изменения по вашим записям." />
          )
        }
      </Query>
    </Screen>
  );
}
