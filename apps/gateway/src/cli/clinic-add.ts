// Подключение клиники (подписчика MyDoc) без релиза приложения:
// npm run clinic:add -- <id> "<Название>" <токен> [base_url] [country_id] [source_id]
import { clinics } from '../db.ts';

const [id, name, token, base_url = 'https://api.my-doc.kz/api', country = '1', source = '1'] = process.argv.slice(2);
if (!id || !name || !token) {
  console.error('Использование: npm run clinic:add -- <id> "<Название>" <токен> [base_url] [country_id] [source_id]');
  process.exit(1);
}
clinics.upsert({ id, name, base_url, token, country_id: +country, source_id: +source });
console.log(`Клиника ${name} (${id}) подключена`);
