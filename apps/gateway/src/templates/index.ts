// Шаблоны протоколов. В API MyDoc метода получения шаблонов нет (docs/QUESTIONS.md, вопрос 5),
// поэтому структура повторяет группы осмотров MyDoc (details[].group_name) и хранится здесь.
import type { Template } from '../types.ts';

const t = (id: string, title: string, fields: Template['fields']): Template => ({ id, title, fields });

export const templates: Template[] = [
  t('uzi-abdomen', 'УЗИ органов брюшной полости', [
    { id: 'liver', label: 'Печень', type: 'textarea', placeholder: 'Размеры, контуры, эхоструктура' },
    { id: 'gallbladder', label: 'Желчный пузырь', type: 'textarea' },
    { id: 'pancreas', label: 'Поджелудочная железа', type: 'textarea' },
    { id: 'spleen', label: 'Селезёнка', type: 'textarea' },
    { id: 'kidneys', label: 'Почки', type: 'textarea' },
    { id: 'conclusion', label: 'Заключение', type: 'textarea', required: true },
    { id: 'recommendations', label: 'Рекомендации', type: 'textarea' },
  ]),
  t('uzi-thyroid', 'УЗИ щитовидной железы', [
    { id: 'right', label: 'Правая доля', type: 'textarea', placeholder: 'Размеры, объём, эхоструктура' },
    { id: 'left', label: 'Левая доля', type: 'textarea' },
    { id: 'isthmus', label: 'Перешеек', type: 'text' },
    { id: 'nodes', label: 'Узловые образования', type: 'select', options: ['Не выявлены', 'Выявлены'] },
    { id: 'conclusion', label: 'Заключение', type: 'textarea', required: true },
    { id: 'recommendations', label: 'Рекомендации', type: 'textarea' },
  ]),
  t('consult', 'Консультативный приём', [
    { id: 'complaints', label: 'Жалобы', type: 'textarea', required: true },
    { id: 'anamnesis', label: 'Анамнез', type: 'textarea' },
    { id: 'objective', label: 'Объективно', type: 'textarea', placeholder: 'АД, ЧСС, состояние' },
    { id: 'diagnosis', label: 'Диагноз', type: 'textarea', required: true },
    { id: 'prescriptions', label: 'Назначения', type: 'textarea' },
    { id: 'recommendations', label: 'Рекомендации', type: 'textarea' },
  ]),
  t('certificate', 'Справка', [
    { id: 'kind', label: 'Вид справки', type: 'select', required: true, options: ['О прохождении обследования', 'Об освобождении от занятий', 'Для бассейна'] },
    { id: 'text', label: 'Текст справки', type: 'textarea', required: true },
    { id: 'valid_until', label: 'Действительна до', type: 'text', placeholder: 'ДД.ММ.ГГГГ' },
  ]),
];
