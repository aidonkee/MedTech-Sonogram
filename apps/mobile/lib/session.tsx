import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, setOnUnauthorized, setToken, store, type AuthResponse, type ClinicLink, type Me } from '@/lib/api';

type Session = {
  ready: boolean;
  offline: boolean; // токен есть, но сервер недоступен
  retry: () => void;
  me: Me | null;
  link: ClinicLink | null; // выбранная клиника и роль
  signIn: (r: AuthResponse) => Promise<void>;
  signOut: () => Promise<void>;
  choose: (l: ClinicLink) => void;
  refresh: () => Promise<void>;
  update: (m: Me) => Promise<void>;
};

const Ctx = React.createContext<Session>(null!);
export const useSession = () => React.useContext(Ctx);

/** Активная клиника: id для запросов и ключей React Query. */
export function useLink() {
  const { link } = useSession();
  if (!link) throw new Error('No clinic selected');
  return link;
}

const same = (a: ClinicLink, b: { clinicId: string; role: string }) => a.clinicId === b.clinicId && a.role === b.role;

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [ready, setReady] = React.useState(false);
  const [offline, setOffline] = React.useState(false);
  const [me, setMe] = React.useState<Me | null>(null);
  const [link, setLink] = React.useState<ClinicLink | null>(null);

  const apply = async (m: Me) => {
    const saved = JSON.parse((await store.get('link')) ?? 'null');
    setMe(m);
    setLink(m.links.find((l) => saved && same(l, saved)) ?? m.links[0] ?? null);
  };

  const signOut = async () => {
    setToken(null);
    await Promise.all([store.del('token'), store.del('link')]);
    qc.clear();
    setMe(null);
    setLink(null);
  };

  const load = () => {
    setOffline(false);
    store.get('token').then(async (t) => {
      if (t) {
        setToken(t);
        await api<Me>('/me').then(apply, (e) => (e.status === 401 ? signOut() : setOffline(true)));
      }
      setReady(true);
    });
  };
  React.useEffect(() => {
    setOnUnauthorized(signOut);
    load();
  }, []);

  const value: Session = {
    ready,
    offline,
    retry: load,
    me,
    link,
    signIn: async (r) => {
      setToken(r.token);
      await store.set('token', r.token);
      await apply(r.me);
    },
    signOut,
    choose: (l) => {
      setLink(l);
      store.set('link', JSON.stringify({ clinicId: l.clinicId, role: l.role }));
    },
    refresh: async () => apply(await api<Me>('/me', { query: { refresh: 1 } })),
    update: apply,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
