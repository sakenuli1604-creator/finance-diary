// Push о бюджетах, чистка названий, повторная отправка разбивки и перевода
process.env.VAPID_PUBLIC_KEY = 'x';
process.env.VAPID_PRIVATE_KEY = 'y';
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('push, названия, повторы');
  const saved = [];
  let titles = [];
  global.__prisma = {
    pushSubscription: { upsert: async (a) => saved.push(a) },
    transaction: {
      findMany: async ({ where }) => (where.splitGroupId ? [{ id: 'p1' }, { id: 'p2' }] : titles),
      findFirst: async () => ({ id: 'p1', splitGroupId: 'g' }),
      updateMany: async (a) => { titles = titles.map((t) => (t.id === a.where.id ? { ...t, title: a.data.title } : t)); },
    },
    transfer: { findFirst: async () => ({ id: 'done' }) },
    $transaction: async (ops) => Promise.all(ops),
  };

  const push = await bundle('server/src/services/pushService.ts', 'pushsvc');
  await check('подписка принимается только от известных push-сервисов по https', async () => {
    for (const ok of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://web.push.apple.com/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
    ]) assert.ok(push.isAllowedEndpoint(ok), ok);
    for (const bad of [
      'http://fcm.googleapis.com/x',
      'https://localhost/x',
      'https://169.254.169.254/latest',
      'https://fcm.googleapis.com.evil.kz/x',
      'https://evilpush.apple.com.example/x',
      'https://fcm.googleapis.com:8080/x',
      'не адрес',
      undefined,
    ]) assert.ok(!push.isAllowedEndpoint(bad), String(bad));
    await assert.rejects(() => push.default.subscribe('u1', { endpoint: 'https://localhost/', keys: { p256dh: 'a', auth: 'b' } }));
    assert.strictEqual(saved.length, 0);
    await push.default.subscribe('u1', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'a', auth: 'b' } });
    assert.strictEqual(saved[0].create.userId, 'u1');
  });

  const tx = (await bundle('server/src/services/transactionService.ts', 'txsvc2')).default;
  await check('чистка названий: сначала только показывает, по команде меняет; обычные названия не трогает', async () => {
    titles = [{ id: '1', title: '- 780,00 ₸ Перевод Анар Б.' }, { id: '2', title: 'Кофе' }];
    const preview = await tx.previewTitleCleanup('u1');
    assert.strictEqual(preview.count, 1);
    assert.strictEqual(preview.samples[0].after, 'Перевод Анар Б.');
    assert.strictEqual(titles[0].title, '- 780,00 ₸ Перевод Анар Б.');
    await tx.applyTitleCleanup('u1');
    assert.deepStrictEqual(titles.map((t) => t.title), ['Перевод Анар Б.', 'Кофе']);
  });

  await check('повторная отправка разбивки и перевода ничего не создаёт заново', async () => {
    const parts = [{ categoryId: 'a', amount: 1 }, { categoryId: 'b', amount: 2 }];
    const res = await tx.createSplit('u1', { clientId: 'c1', accountId: 'a', type: 'expense', parts });
    assert.strictEqual(res.length, 2);
    const transfers = (await bundle('server/src/services/transferService.ts', 'trsvc')).default;
    assert.strictEqual((await transfers.create('u1', { clientId: 'c2', fromAccountId: 'a', toAccountId: 'b', amount: 5 })).id, 'done');
  });

  summary();
})();
