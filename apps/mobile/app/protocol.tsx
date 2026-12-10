import * as React from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Query, Screen, SectionTitle } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { api, type Protocol, type Template } from '@/lib/api';
import { notify } from '@/lib/confirm';
import { useTemplates } from '@/lib/queries';
import { useLink } from '@/lib/session';

/** Протокол приёма по шаблону. ИИ раскладывает свободный текст (или диктовку с клавиатуры) по полям, врач проверяет и сохраняет. */
export default function ProtocolScreen() {
  const { patientId, appointmentId, id } = useLocalSearchParams<{ patientId: string; appointmentId?: string; id?: string }>();
  const { clinicId } = useLink();
  const qc = useQueryClient();
  const templates = useTemplates();
  const [templateId, setTemplateId] = React.useState<string>();
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [text, setText] = React.useState('');
  const ai = useQuery({ queryKey: ['ai-status'], queryFn: () => api<{ enabled: boolean }>('/ai/status'), staleTime: Infinity });
  const existing = useQuery({
    queryKey: [clinicId, 'protocol', id],
    queryFn: () => api<Protocol>(`/d/${clinicId}/protocols/${id}`),
    enabled: !!id,
  });

  React.useEffect(() => {
    if (existing.data) {
      setTemplateId(existing.data.templateId);
      setValues(existing.data.values);
    }
  }, [existing.data]);

  const fill = useMutation({
    mutationFn: (templateId: string) => api<{ values: Record<string, string> }>('/ai/fill', { method: 'POST', body: { templateId, text } }),
    onSuccess: (r) => setValues((v) => ({ ...v, ...Object.fromEntries(Object.entries(r.values).filter(([, x]) => x.trim())) })),
    onError: (e) => notify('ИИ-помощник', e.message),
  });
  const save = useMutation({
    mutationFn: (templateId: string) =>
      id
        ? api(`/d/${clinicId}/protocols/${id}`, { method: 'PUT', body: { templateId, values } })
        : api(`/d/${clinicId}/protocols`, { method: 'POST', body: { patientId: +patientId, appointmentId: appointmentId ? +appointmentId : null, templateId, values } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [clinicId, 'patient', +patientId] });
      qc.invalidateQueries({ queryKey: [clinicId, 'protocol', id] });
      notify('Протокол сохранён', 'Он появится в карте пациента. Отправка в MyDoc — после подключения метода API.');
      router.back();
    },
    onError: (e) => notify('Не удалось сохранить', e.message),
  });

  const field = (t: Template['fields'][number]) => {
    const set = (v: string) => setValues({ ...values, [t.id]: v });
    return (
      <View key={t.id} className="gap-2">
        <Label nativeID={t.id}>{t.label + (t.required ? ' *' : '')}</Label>
        {t.type === 'select' ? (
          <View className="flex-row flex-wrap gap-2">
            {t.options!.map((o) => (
              <Button key={o} className="h-11" variant={values[t.id] === o ? 'default' : 'outline'} onPress={() => set(o)}>
                <Text>{o}</Text>
              </Button>
            ))}
          </View>
        ) : t.type === 'textarea' ? (
          <Textarea aria-labelledby={t.id} value={values[t.id] ?? ''} onChangeText={set} placeholder={t.placeholder} />
        ) : (
          <Input aria-labelledby={t.id} value={values[t.id] ?? ''} onChangeText={set} placeholder={t.placeholder} />
        )}
      </View>
    );
  };

  return (
    <Screen>
      <Query q={templates}>
        {(list) => {
          const t = list.find((x) => x.id === (templateId ?? list[0]?.id))!;
          return (
            <View className="gap-4">
              <SectionTitle>Шаблон</SectionTitle>
              <View className="flex-row flex-wrap gap-2">
                {list.map((x) => (
                  <Button key={x.id} size="sm" variant={x.id === t.id ? 'secondary' : 'ghost'} onPress={() => setTemplateId(x.id)}>
                    <Text>{x.title}</Text>
                  </Button>
                ))}
              </View>
              {ai.data?.enabled && (
                <View className="bg-muted gap-2 rounded-lg p-3">
                  <Label nativeID="ai">Опишите приём своими словами или надиктуйте с клавиатуры</Label>
                  <Textarea aria-labelledby="ai" value={text} onChangeText={setText} placeholder="Например: печень не увеличена, контуры ровные…" />
                  <Button variant="outline" disabled={fill.isPending || text.trim().length < 10} onPress={() => fill.mutate(t.id)}>
                    <Text>{fill.isPending ? 'Заполняем…' : 'Заполнить поля по тексту'}</Text>
                  </Button>
                </View>
              )}
              {t.fields.map(field)}
              <Button size="lg" disabled={save.isPending} onPress={() => save.mutate(t.id)}>
                <Text>{save.isPending ? 'Сохраняем…' : 'Сохранить протокол'}</Text>
              </Button>
            </View>
          );
        }}
      </Query>
    </Screen>
  );
}
