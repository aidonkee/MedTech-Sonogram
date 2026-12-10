import { router } from 'expo-router';
import { Empty, Query, Row, Screen } from '@/components/common';
import { formatDate } from '@/lib/format';
import { useRecords } from '@/lib/queries';

export default function Records() {
  const q = useRecords();
  return (
    <Screen onRefresh={q.refetch}>
      <Query q={q}>
        {(list) =>
          list.length ? (
            list.map((r) => (
              <Row
                key={r.id}
                icon="document-text-outline"
                title={r.title}
                subtitle={`${formatDate(r.date)} · ${r.doctorName}`}
                onPress={() => router.push(`/record/${r.id}`)}
              />
            ))
          ) : (
            <Empty text="Здесь появятся заключения врачей после приёма." />
          )
        }
      </Query>
    </Screen>
  );
}
