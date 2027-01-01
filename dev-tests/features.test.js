// Отзыв входа после смены пароля, перенос остатка бюджета, защита от дублей, шаблоны, уведомления, офлайн-очередь
process.env.TZ = 'UTC';
process.env.JWT_SECRET = 'test-secret';
const path = require('path');
const os = require('os');
const fs = require('fs');
const esbuild = require('esbuild');
const { bundle, ROOT } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

// Клиентский стор с настоящим zustand: подменяем только сетевой API
async function bundleOutbox() {
  const outfile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fd-test-')), 'outbox.js');
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'client/src/store/outboxStore.ts')],
    bundle: true, platform: 'node', outfile, logLevel: 'error',
    plugins: [{ name: 'api-stub', setup(b) {
      b.onResolve({ filter: /api\/(transactions|transfers)$/ }, () => ({ path: 'api', namespace: 'stub' }));
      b.onResolve({ filter: /^zustand$/ }, () => ({ path: 'zustand', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({ contents: args.path === 'zustand' ? `
        const create = (initializer) => {
          let state;
          const set = (partial) => {
            state = { ...state, ...(typeof partial === 'function' ? partial(state) : partial) };
          };
          const get = () => state;
          state = initializer(set, get);
          const hook = (selector) => (selector ? selector(state) : state);
          hook.getState = get;
          hook.setState = set;
          return hook;
        };
        module.exports = { create };
      ` : `module.exports = {
        transactionsAPI: { create: (d) => global.__send(d), createSplit: (d) => global.__send(d, 'split') },
        transfersAPI: { create: (d) => global.__send(d, 'transfer') },
      };`, loader: 'js' }));
    } }],
  });
  return require(outfile);
}

(async () => {
  console.log('новые функции');
  let user = { id: 'u1', tokenVersion: 0 };
  let budgetRows = [];
  let spentByCall = [];
  let templates = [];
  const log = [];
  global.__prisma = {
    user: {
      findUnique: async () => user,
      update: async (a) => { log.push(['user.update', a]); return user; },
    },
    pushSubscription: { deleteMany: async () => ({}) },
    passwordResetToken: {
      findUnique: async () => ({ userId: 'u1', expiresAt: new Date(Date.now() + 60000), usedAt: null }),
      deleteMany: async () => ({}),
    },
    $transaction: async (arg) => (Array.isArray(arg) ? Promise.all(arg) : arg(global.__prisma)),
    budget: { findMany: async () => budgetRows },
    transaction: {
      findMany: async () => spentByCall.shift() || [],
      findFirst: async () => ({ id: 'already', clientId: 'abc' }),
      create: async () => { throw new Error('не должно создаваться'); },
    },
    transactionTemplate: {
      count: async () => templates.length,
      create: async ({ data }) => { templates.push({ id: `t${templates.length}`, ...data }); return templates.at(-1); },
      deleteMany: async ({ where }) => ({ count: templates.filter((t) => t.id === where.id && t.userId === where.userId).length }),
    },
  };

  const { generateToken } = await bundle('server/src/utils/jwt.ts', 'jwt');
  const { authenticate } = await bundle('server/src/middlewares/auth.ts', 'authmw');
  const call = async (token) => {
    let status = 200, passed = false;
    const res = { status: (c) => { status = c; return { json: () => {} }; } };
    await authenticate({ headers: { authorization: `Bearer ${token}` } }, res, (err) => { passed = !err; if (err) status = 500; });
    return { status, passed };
  };

  await check('старый токен без версии работает, пока пароль не меняли', async () => {
    assert.ok((await call(generateToken({ userId: 'u1', email: 'a@b.c' }))).passed);
  });
  await check('после смены пароля прежний токен отозван (401), новый проходит', async () => {
    const old = generateToken({ userId: 'u1', email: 'a@b.c', tv: 0 });
    user = { id: 'u1', tokenVersion: 1 };
    assert.strictEqual((await call(old)).status, 401);
    assert.ok((await call(generateToken({ userId: 'u1', email: 'a@b.c', tv: 1 }))).passed);
  });
  await check('сброс пароля увеличивает tokenVersion', async () => {
    const auth = (await bundle('server/src/services/authService.ts', 'authsvc')).default;
    await auth.resetPassword('x', 'newpassword');
    const upd = log.find((l) => l[0] === 'user.update')[1];
    assert.deepStrictEqual(upd.data.tokenVersion, { increment: 1 });
  });

  const budgets = (await bundle('server/src/services/budgetService.ts', 'budgetsvc')).default;
  const budget = (extra) => ({ id: 'b1', userId: 'u1', amount: 100, currency: '₸', period: 'monthly', createdAt: new Date('2020-01-01'), ...extra });
  const spend = (n) => [{ amount: n, currency: '₸' }];

  await check('перенос остатка: потратили 70 из 100 → в этом периоде лимит 130', async () => {
    budgetRows = [budget({ rollover: true })];
    spentByCall = [spend(20), spend(70)]; // текущий, прошлый
    const [b] = await budgets.getAll('u1');
    assert.strictEqual(b.carried, 30);
    assert.strictEqual(b.limit, 130);
    assert.strictEqual(b.remaining, 110);
  });
  await check('перерасход не переносится; без галочки и для нового бюджета переноса нет', async () => {
    budgetRows = [budget({ rollover: true })];
    spentByCall = [spend(0), spend(500)];
    assert.strictEqual((await budgets.getAll('u1'))[0].limit, 100);
    budgetRows = [budget({ rollover: false })];
    spentByCall = [spend(0)];
    assert.strictEqual((await budgets.getAll('u1'))[0].limit, 100);
    budgetRows = [budget({ rollover: true, createdAt: new Date() })];
    spentByCall = [spend(0)];
    assert.strictEqual((await budgets.getAll('u1'))[0].carried, 0);
  });

  await check('повторная отправка с тем же clientId не создаёт вторую операцию', async () => {
    const tx = (await bundle('server/src/services/transactionService.ts', 'txsvc')).default;
    const res = await tx.create('u1', { clientId: 'abc', accountId: 'a', categoryId: 'c', type: 'expense', amount: 5 });
    assert.strictEqual(res.id, 'already');
  });

  await check('шаблоны: чужой удалить нельзя, пустое имя и неверный тип отклоняются', async () => {
    const svc = (await bundle('server/src/services/templateService.ts', 'tplsvc')).default;
    const t = await svc.create('u1', { name: ' Кофе ', type: 'expense', amount: '900' });
    assert.strictEqual(t.name, 'Кофе');
    assert.strictEqual(t.amount, 900);
    await assert.rejects(() => svc.delete('u2', t.id), /not found/);
    await svc.delete('u1', t.id);
    await assert.rejects(() => svc.create('u1', { name: '  ', type: 'expense' }));
    await assert.rejects(() => svc.create('u1', { name: 'x', type: 'transfer' }));
  });

  await check('уведомления: каждый порог 80% и 100% — один раз за период', async () => {
    const { pickNewAlerts } = await bundle('client/src/utils/budgetAlerts.ts', 'alerts');
    const a = { budgetId: 'b1', budgetName: 'Еда', percentage: 85, isOverBudget: false, periodStart: '2026-12' };
    const first = pickNewAlerts([a], []);
    assert.strictEqual(first.length, 1);
    assert.strictEqual(pickNewAlerts([a], [first[0].key]).length, 0);
    assert.strictEqual(pickNewAlerts([{ ...a, percentage: 100, isOverBudget: true }], [first[0].key]).length, 1);
    assert.strictEqual(pickNewAlerts([{ ...a, periodStart: '2027-01' }], [first[0].key]).length, 1);
  });

  // ---------- офлайн-очередь
  const store = {};
  global.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  store['fd-cache:user'] = JSON.stringify({ id: 'u1' });
  const { useOutboxStore } = await bundleOutbox();
  const op = (clientId) => ({ clientId, amount: 10, type: 'expense', accountId: 'a', categoryId: 'c' });
  const queued = () => JSON.parse(store['fd-outbox']).map((i) => i.data.clientId);

  await check('офлайн-очередь: без сети всё остаётся, при сети уходит по порядку', async () => {
    useOutboxStore.getState().add(op('1'));
    useOutboxStore.getState().add(op('2'));
    global.__send = async () => { throw { request: {} }; };
    assert.strictEqual(await useOutboxStore.getState().flush(), 0);
    assert.deepStrictEqual(queued(), ['1', '2']);
    const sent = [];
    global.__send = async (d) => { sent.push(d.clientId); };
    assert.strictEqual(await useOutboxStore.getState().flush(), 2);
    assert.deepStrictEqual(sent, ['1', '2']);
    assert.deepStrictEqual(queued(), []);
  });
  await check('отклонённая сервером операция помечается и не блокирует остальные; чужие не отправляются', async () => {
    useOutboxStore.getState().add(op('bad'));
    useOutboxStore.getState().add(op('good'));
    store['fd-outbox'] = JSON.stringify([...JSON.parse(store['fd-outbox']), { userId: 'u2', data: op('foreign') }]);
    const sent = [];
    global.__send = async (d) => {
      if (d.clientId === 'bad') throw { response: { status: 400, data: { message: 'Account not found' } } };
      sent.push(d.clientId);
    };
    await useOutboxStore.getState().flush();
    assert.deepStrictEqual(sent, ['good']);
    assert.deepStrictEqual(queued(), ['bad', 'foreign']);
    assert.strictEqual(JSON.parse(store['fd-outbox'])[0].error, 'Account not found');
  });

  await check('офлайн-очередь: разбивка и перевод уходят своими запросами', async () => {
    store['fd-outbox'] = '[]';
    useOutboxStore.getState().add({ clientId: 's', type: 'expense', accountId: 'a', parts: [{ categoryId: 'c', amount: 1 }, { categoryId: 'd', amount: 2 }] }, 'split');
    useOutboxStore.getState().add({ clientId: 'tr', fromAccountId: 'a', toAccountId: 'b', amount: 5 }, 'transfer');
    const kinds = [];
    global.__send = async (d, kind) => { kinds.push(`${d.clientId}:${kind}`); };
    assert.strictEqual(await useOutboxStore.getState().flush(), 2);
    assert.deepStrictEqual(kinds, ['s:split', 'tr:transfer']);
  });

  summary();
})();
