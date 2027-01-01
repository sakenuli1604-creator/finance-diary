// Запускает все *.test.js по очереди, каждый в отдельном процессе
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit', env: { ...process.env, TZ: 'Asia/Almaty' } });
  if (r.status !== 0) failed++;
  console.log('');
}
console.log(failed ? `Провалено файлов: ${failed}` : 'Все проверки прошли');
process.exit(failed ? 1 : 0);
