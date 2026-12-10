// Asia/Almaty = UTC+5 круглый год (без DST), поэтому фиксированный сдвиг.
const OFFSET = 5 * 3600;

const shifted = (ts: number) => new Date((ts + OFFSET) * 1000).toISOString();
export const dateOf = (ts: number) => shifted(ts).slice(0, 10); // YYYY-MM-DD
export const timeOf = (ts: number) => shifted(ts).slice(11, 16); // HH:MM
export const dayStart = (date: string) => Date.parse(`${date}T00:00:00+05:00`) / 1000;
export const today = () => dateOf(Date.now() / 1000);
export const hhmm = (sec: number) =>
  `${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}`;
export const secOf = (time: string) => +time.slice(0, 2) * 3600 + +time.slice(3, 5) * 60;
export const addDays = (date: string, n: number) => dateOf(dayStart(date) + n * 86400);
// "YYYY-MM-DD HH:MM:SS" — формат last_update_time в MyDoc
export const stamp = (ts = Date.now() / 1000) => shifted(ts).slice(0, 19).replace('T', ' ');
