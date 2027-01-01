// Собирает один TS-модуль проекта в CommonJS-файл, подменяя тяжёлые зависимости заглушками:
//  - ../lib/prisma          -> global.__prisma (его подставляет сам тест)
//  - exchangeRateService, utils/currency (сервер) -> курсы пустые, конвертация возвращает сумму как есть
//  - pdfWorkerSetup, pdfjs-dist (клиент) -> пустые объекты
//  - zustand, zustand/middleware -> минимальные заглушки (нужны только чистые функции из стора)
const esbuild = require('esbuild');
const path = require('path');
const os = require('os');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..', '..');

const stubs = [
  [/lib\/prisma$/, 'module.exports = { get prisma() { return global.__prisma; } };'],
  [/exchangeRateService$/, 'module.exports = { getExchangeRates: async () => ({ rates: {} }) };'],
  [/^web-push$/, 'module.exports = { setVapidDetails() {}, sendNotification: async () => ({}) };'],
  [/^jsonwebtoken$/, `const encode = (p) => Buffer.from(JSON.stringify(p)).toString('base64url');
    module.exports = {
      sign: (payload) => 'h.' + encode(payload) + '.s',
      verify: (token) => JSON.parse(Buffer.from(String(token).split('.')[1] || '', 'base64url').toString()),
    };`],
  [/^bcryptjs$/, 'module.exports = { hash: async (v) => "hash:" + v, compare: async (v, h) => h === "hash:" + v };'],
  [/utils\/currency$/, 'module.exports = { convertAmount: (a) => a, SUPPORTED_CURRENCIES: [] };'],
  [/pdfWorkerSetup$/, 'module.exports = { pdfjsLib: {} };'],
  [/^pdfjs-dist/, 'module.exports = {};'],
  [/^zustand\/middleware$/, 'module.exports = { persist: (fn) => fn };'],
  [/^zustand$/, 'module.exports = { create: () => () => ({}) };'],
];

async function bundle(relativeEntry, name) {
  const outfile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fd-test-')), `${name}.js`);
  await esbuild.build({
    entryPoints: [path.join(ROOT, relativeEntry)],
    bundle: true,
    platform: 'node',
    outfile,
    logLevel: 'error',
    plugins: [
      {
        name: 'stubs',
        setup(b) {
          stubs.forEach(([filter, code], i) => {
            b.onResolve({ filter }, (args) => ({ path: `${args.path}#${i}`, namespace: 'stub' }));
            b.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => {
              const idx = Number(args.path.split('#').pop());
              return { contents: stubs[idx][1], loader: 'js' };
            });
          });
        },
      },
    ],
  });
  return require(outfile);
}

module.exports = { bundle, ROOT };
