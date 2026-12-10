// Вымышленные данные двух тестовых клиник для mock MyDoc. Все ФИО, ИИН и телефоны выдуманы.
import { addDays, dayStart, secOf, stamp, today } from '../time.ts';

export type Sub = ReturnType<typeof clinicA>;

const at = (date: string, time: string) => dayStart(date) + secOf(time);

function journal(id: number, patient_id: number, master_id: number, branch_id: number, date: string, time: string,
  svc: { id: number; cost: number; duration: number }, status: number) {
  // Как в реальном API: day — полночь (ts), timefrom/timeto — секунды от начала дня.
  const timefrom = secOf(time), created = at(date, time) - 7 * 86400;
  return {
    id, patient_id, dateadd: created, day: dayStart(date), timefrom, timeto: timefrom + svc.duration,
    send_notice: 1, comment: '', master_id, status, rec_status: 1, token: `tok${id}`, branch_id, 'reg_from ': 1,
    last_update_time: stamp(created),
    details: [{ detail_id: id * 10, service_id: svc.id, cost: svc.cost, serv_cost: svc.cost, sal_value: 0, duration: svc.duration, detail_status: 1 }],
  };
}

const seeing = (id: number, patient_id: number, user_id: number, branch_id: number, date: string, groups: [string, string][]) => ({
  id, patient_id, user_id, branch_id, create_date: at(date, '12:00'), status: 1, token: `see${id}`,
  last_update_time: stamp(at(date, '12:30')),
  details: groups.map(([group_name, data], i) => ({ detail_id: id * 10 + i, group_num: i + 1, group_name, data })),
});

const patient = (id: number, branch_id: number, fio: string, dob: string, sex: number, phone: string, iin: string) => ({
  id, branch_id, fio, is_teen: 0, description: null, dob: dob.split('-').reverse().join('.'), sex, phone: phone.replace(/\D/g, ''), iin, resident: 1, passport: null, address: null,
  flat_num: null, createdate: dayStart('2025-01-15'), pac_city: null, online_access: 1, send_notice: 1, reg_from: 0,
  last_update_time: stamp(dayStart('2025-01-15')),
});

const service = (id: number, branch_id: number, cat_id: number, name: string, cost: number, duration: number) => ({
  id, branch_id, cat_id, is_set: 0, name, is_action: 0, cost: String(cost), solary_cost: '0', duration, isonline: 1,
  onlinename: name, description: '', status: 1, show_onsite: 1, show_mydoc: 1,
});

/** График: каждый день, кроме воскресенья, на 30 дней назад и 21 вперёд. */
function worktime(rows: { user: number; branch: number; from: string; to: string }[]) {
  const out: any[] = [];
  let id = 1;
  for (let i = -30; i <= 21; i++) {
    const date = addDays(today(), i);
    if (new Date(dayStart(date) * 1000 + 5 * 3600e3).getUTCDay() === 0) continue;
    for (const r of rows)
      out.push({ id: id++, branch_id: r.branch, day: dayStart(date), doc_id: r.user, user_id: 0,
        time_from: secOf(r.from), time_to: secOf(r.to), date_added: dayStart(date), is_staff: 1 });
  }
  return out;
}

const common = {
  countries: [{ id: 1, flag: '🇰🇿', name: 'Казахстан', prefix: '7', code: 'KZ', mask: '999 999 9999' }],
  patientsources: [{ id: 1, name: 'Регистратура' }, { id: 21, name: 'Мобильное приложение' }],
};

export function clinicA() {
  const d = today();
  const services = [
    service(101, 1, 10, 'УЗИ органов брюшной полости', 9000, 1800),
    service(102, 1, 10, 'УЗИ щитовидной железы', 7000, 1200),
    service(103, 1, 11, 'Консультация терапевта', 6000, 1800),
    service(104, 1, 11, 'Консультация гинеколога', 8000, 1800),
    service(201, 2, 12, 'УЗИ органов малого таза', 9500, 1800),
    service(202, 2, 12, 'УЗИ почек и мочевого пузыря', 7500, 1200),
  ];
  const s = (id: number) => { const x = services.find((v) => v.id === id)!; return { id, cost: +x.cost, duration: x.duration }; };
  return {
    ...common,
    branches: [
      { id: 1, name: 'Центральный филиал', short_name: 'ЦФ', director: 'Тестов Т. Т.', bin: '000000000001' },
      { id: 2, name: 'Филиал «Север»', short_name: 'Север', director: 'Тестов Т. Т.', bin: '000000000001' },
    ],
    servicecategories: [{ id: 10, branch_id: 1, name: 'УЗИ-диагностика' }, { id: 11, branch_id: 1, name: 'Консультации' }, { id: 12, branch_id: 2, name: 'УЗИ-диагностика' }],
    services,
    users: [
      { id: 7, fullname: 'Ахметова Динара Сериковна', username: 'akhmetova' },
      { id: 8, fullname: 'Иванов Сергей Петрович', username: 'ivanov' },
      { id: 9, fullname: 'Касымова Алия Маратовна', username: 'kasymova' },
    ],
    positions: [
      { id: 1, name: 'Врач УЗИ-диагностики', description: '', branch_id: 1 },
      { id: 2, name: 'Врач-терапевт', description: '', branch_id: 1 },
      { id: 3, name: 'Врач акушер-гинеколог', description: '', branch_id: 1 },
    ],
    userpositions: [
      { id: 1, user_id: 7, pos_id: '1', branch_id: 1 }, { id: 2, user_id: 7, pos_id: '1', branch_id: 2 },
      { id: 3, user_id: 8, pos_id: '2', branch_id: 1 }, { id: 4, user_id: 9, pos_id: '3', branch_id: 1 },
    ],
    staffServices: { 7: [101, 102, 201, 202], 8: [103], 9: [104] } as Record<number, number[]>,
    worktime: worktime([
      { user: 7, branch: 1, from: '09:00', to: '14:00' }, { user: 7, branch: 2, from: '15:00', to: '19:00' },
      { user: 8, branch: 1, from: '09:00', to: '18:00' }, { user: 9, branch: 1, from: '10:00', to: '17:00' },
    ]),
    patients: [
      patient(1001, 1, 'Сапарова Айгерим Бекетовна', '1995-03-12', 0, '+7 700 100 00 01', '950312400123'),
      patient(1002, 1, 'Нурланов Ерлан Даулетович', '1988-07-24', 1, '+7 700 100 00 02', '880724300456'),
      patient(1003, 2, 'Ким Ольга Викторовна', '1979-11-05', 0, '+7 700 100 00 03', '791105400789'),
    ],
    journal: [
      journal(5001, 1001, 7, 1, addDays(d, -30), '10:00', s(101), 2),
      journal(5002, 1001, 8, 1, addDays(d, -10), '11:00', s(103), 2),
      journal(5003, 1001, 7, 1, addDays(d, 2), '12:00', s(102), 4),
      journal(5004, 1002, 7, 1, d, '10:00', s(101), 4),
      journal(5005, 1003, 7, 1, d, '11:30', s(102), 1),
      journal(5006, 1002, 8, 1, addDays(d, -45), '09:30', s(103), 2),
    ],
    'patient-seeing': [
      seeing(801, 1001, 7, 1, addDays(d, -30), [
        ['Печень', 'Размеры в норме, контуры ровные, эхоструктура однородная.'],
        ['Желчный пузырь', 'Не увеличен, стенки не утолщены, конкременты не визуализируются.'],
        ['Поджелудочная железа', 'Без особенностей.'],
        ['Заключение', 'Эхопризнаков патологии органов брюшной полости не выявлено.'],
        ['Рекомендации', 'Контрольное УЗИ через 12 месяцев.'],
      ]),
      seeing(802, 1001, 8, 1, addDays(d, -10), [
        ['Жалобы', 'Периодическая головная боль, утомляемость.'],
        ['Объективно', 'АД 120/80, ЧСС 72. Состояние удовлетворительное.'],
        ['Диагноз', 'Астенический синдром.'],
        ['Назначения', 'Режим сна 7–8 часов, общий анализ крови.'],
      ]),
      seeing(803, 1002, 8, 1, addDays(d, -45), [
        ['Жалобы', 'Боль в горле, температура 37,5.'],
        ['Диагноз', 'Острый фарингит.'],
        ['Назначения', 'Обильное питьё, полоскания. Повторный осмотр через 5 дней.'],
      ]),
    ],
    journalpayments: [
      { id: 7001, parent_id: 0, operation_type: 'income', record_id: 5001, stock_movement_id: 0, is_product: 0, shift_id: 1, cash_id: 3, master_id: 7, client_id: 1001, user_id: 7, cbitem_type: '6', money: '9000.00', comment: null, status: 1, date: dayStart(addDays(d, -30)), date_added: dayStart(addDays(d, -30)), branch_id: 1, check_id: 9001, last_update_time: stamp() },
      { id: 7002, parent_id: 0, operation_type: 'income', record_id: 5002, stock_movement_id: 0, is_product: 0, shift_id: 2, cash_id: 3, master_id: 8, client_id: 1001, user_id: 8, cbitem_type: '6', money: '6000.00', comment: null, status: 1, date: dayStart(addDays(d, -10)), date_added: dayStart(addDays(d, -10)), branch_id: 1, check_id: 9002, last_update_time: stamp() },
    ],
    paymentchecks: [
      { id: 9001, parent_id: 0, number: '312000101', patient_id: 1001, author_id: 7, money: 9000, type: 2, mode: 0, token: 'demo', time: at(addDays(d, -30), '10:40'), url: 'https://example.com/demo-check/9001', status: 1, branch_id: 1 },
      { id: 9002, parent_id: 0, number: '312000102', patient_id: 1001, author_id: 8, money: 6000, type: 2, mode: 0, token: 'demo', time: at(addDays(d, -10), '11:40'), url: 'https://example.com/demo-check/9002', status: 1, branch_id: 1 },
    ],
    journaldatalog: [] as any[],
  };
}

export function clinicB(): Sub {
  const d = today();
  const services = [
    service(301, 11, 20, 'Консультация кардиолога', 10000, 1800),
    service(302, 11, 20, 'ЭКГ с расшифровкой', 5000, 900),
    service(303, 11, 21, 'УЗИ сердца (ЭхоКГ)', 14000, 2400),
  ];
  return {
    ...common,
    branches: [{ id: 11, name: 'Главный корпус', short_name: 'ГК', director: 'Демов Д. Д.', bin: '000000000002' }],
    servicecategories: [{ id: 20, branch_id: 11, name: 'Кардиология' }, { id: 21, branch_id: 11, name: 'УЗИ-диагностика' }],
    services,
    users: [
      { id: 31, fullname: 'Ахметова Динара Сериковна', username: 'akhmetova' },
      { id: 32, fullname: 'Беков Арман Нурланович', username: 'bekov' },
    ],
    positions: [{ id: 5, name: 'Врач УЗИ-диагностики', description: '', branch_id: 11 }, { id: 6, name: 'Врач-кардиолог', description: '', branch_id: 11 }],
    userpositions: [{ id: 11, user_id: 31, pos_id: '5', branch_id: 11 }, { id: 12, user_id: 32, pos_id: '6', branch_id: 11 }],
    staffServices: { 31: [303], 32: [301, 302] },
    worktime: worktime([{ user: 31, branch: 11, from: '14:00', to: '18:00' }, { user: 32, branch: 11, from: '09:00', to: '16:00' }]),
    patients: [
      patient(2001, 11, 'Сапарова Айгерим Бекетовна', '1995-03-12', 0, '+7 700 100 00 01', '950312400123'),
      patient(2002, 11, 'Омаров Тимур Асланович', '1970-02-17', 1, '+7 700 100 00 04', '700217300321'),
    ],
    journal: [
      journal(6001, 2001, 32, 11, addDays(d, -20), '09:00', { id: 301, cost: 10000, duration: 1800 }, 2),
      journal(6002, 2002, 31, 11, d, '14:30', { id: 303, cost: 14000, duration: 2400 }, 4),
    ],
    'patient-seeing': [
      seeing(901, 2001, 32, 11, addDays(d, -20), [
        ['Жалобы', 'Учащённое сердцебиение при нагрузке.'],
        ['Диагноз', 'Синусовая тахикардия.'],
        ['Рекомендации', 'Ограничить кофеин, ЭКГ через 3 месяца.'],
      ]),
    ],
    journalpayments: [],
    paymentchecks: [],
    journaldatalog: [],
  };
}
