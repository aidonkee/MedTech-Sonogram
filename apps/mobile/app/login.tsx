import * as React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { Screen } from '@/components/common';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { api, type AuthResponse, type OtpResponse } from '@/lib/api';
import { useSession } from '@/lib/session';

type Mode = 'password' | 'code';

export default function Login() {
  const { signIn } = useSession();
  const [mode, setMode] = React.useState<Mode>('code');
  const [phone, setPhone] = React.useState('+7 ');
  const [secret, setSecret] = React.useState('');
  const [sent, setSent] = React.useState<OtpResponse | null>(null);

  const done = async (r: AuthResponse) => {
    await signIn(r);
    router.replace('/');
  };
  const request = useMutation({ mutationFn: () => api<OtpResponse>('/auth/otp/request', { method: 'POST', body: { phone } }), onSuccess: setSent });
  const login = useMutation({
    mutationFn: () =>
      mode === 'password'
        ? api<AuthResponse>('/auth/login', { method: 'POST', body: { phone, password: secret } })
        : api<AuthResponse>('/auth/otp/verify', { method: 'POST', body: { phone, code: secret } }),
    onSuccess: done,
  });
  const error = request.error ?? login.error;
  const askCode = mode === 'code' && !sent;
  const busy = request.isPending || login.isPending;

  return (
    <Screen className="gap-5">
      <Text className="text-muted-foreground">
        Один вход для пациентов и врачей. Мы найдём вашу карту во всех клиниках, подключённых к MyDoc.
      </Text>
      <View className="gap-2">
        <Label nativeID="phone">Номер телефона</Label>
        <Input aria-labelledby="phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" editable={!sent} />
      </View>
      {!askCode && (
        <View className="gap-2">
          <Label nativeID="secret">{mode === 'code' ? 'Код из WhatsApp' : 'Пароль'}</Label>
          <Input
            aria-labelledby="secret"
            value={secret}
            onChangeText={setSecret}
            secureTextEntry={mode === 'password'}
            keyboardType={mode === 'code' ? 'number-pad' : 'default'}
            autoComplete={mode === 'code' ? 'one-time-code' : 'current-password'}
            maxLength={mode === 'code' ? 6 : undefined}
          />
          {sent?.demoCode && <Text className="text-muted-foreground text-sm">Демо-режим: код {sent.demoCode}</Text>}
        </View>
      )}
      {error && (
        <Alert icon="alert-circle-outline" variant="destructive">
          <AlertTitle>Не получилось войти</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      <Button size="lg" disabled={busy} onPress={() => (askCode ? request.mutate() : login.mutate())}>
        <Text>{busy ? 'Подождите…' : askCode ? 'Получить код' : 'Войти'}</Text>
      </Button>
      <Button
        variant="ghost"
        onPress={() => {
          setMode(mode === 'code' ? 'password' : 'code');
          setSent(null);
          setSecret('');
          request.reset();
          login.reset();
        }}>
        <Text>{mode === 'code' ? 'Войти по паролю' : 'Войти по коду из WhatsApp'}</Text>
      </Button>
    </Screen>
  );
}
