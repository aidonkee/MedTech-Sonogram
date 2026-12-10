/** ИИН РК: ГГММДД + цифра века и пола (1–2: XIX, 3–4: XX, 5–6: XXI; нечётная — мужской). */
export function parseIin(iin: string): { dob: string; sex: '0' | '1' } | null {
  if (!/^\d{12}$/.test(iin)) return null;
  const c = +iin[6];
  if (c < 1 || c > 6) return null;
  const year = 1800 + Math.ceil(c / 2) * 100 - 100 + +iin.slice(0, 2);
  const dob = `${year}-${iin.slice(2, 4)}-${iin.slice(4, 6)}`;
  return Number.isNaN(Date.parse(dob)) ? null : { dob, sex: c % 2 ? '1' : '0' };
}
