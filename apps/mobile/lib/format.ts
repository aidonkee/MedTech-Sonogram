// Даты MyDoc приходят как 'YYYY-MM-DD' и 'HH:MM' по времени Алматы (UTC+5), поэтому считаем без часовых поясов.
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

const parts = (d: string) => d.split('-').map(Number) as [number, number, number];
const weekday = (d: string) => {
  const [y, m, day] = parts(d);
  return new Date(Date.UTC(y, m - 1, day)).getUTCDay();
};

/** «пт, 12 дек» или «пт, 12 дек, 14:30» */
export function formatDate(d: string, time?: string) {
  const [, m, day] = parts(d);
  return `${WD[weekday(d)]}, ${day} ${MON[m - 1]}${time ? `, ${time}` : ''}`;
}

/** Сегодня по Алматы: 'YYYY-MM-DD' */
export const today = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);

export function addDays(d: string, n: number) {
  const [y, m, day] = parts(d);
  return new Date(Date.UTC(y, m - 1, day + n)).toISOString().slice(0, 10);
}

export const money = (n: number) => `${n.toLocaleString('ru-RU')} ₸`;

/** +7 700 100 00 01 */
export function formatPhone(p: string) {
  const d = p.replace(/\D/g, '');
  return d.length === 11 ? `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : p;
}

/** 12.03.1985 — для дат рождения */
export const formatDay = (d: string) => d.slice(0, 10).split('-').reverse().join('.');
