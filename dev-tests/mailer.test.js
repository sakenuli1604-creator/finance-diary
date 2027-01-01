// Отправка писем по HTTPS API (Brevo / Resend) — с подменённым fetch, без сети
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('mailer');
  const { sendMail } = await bundle('server/src/utils/mailer.ts', 'mailer');
  const msg = { to: 'a@b.c', subject: 'S', html: '<b>h</b>', text: 't' };
  let calls = [];
  global.fetch = async (url, opt) => (calls.push({ url, opt }), { ok: true, status: 201, text: async () => '' });
  const reset = () => { calls = []; delete process.env.BREVO_API_KEY; delete process.env.RESEND_API_KEY; process.env.MAIL_FROM_EMAIL = 'me@example.com'; };

  await check('Brevo: адрес, ключ в заголовке, отправитель в теле', async () => {
    reset(); process.env.BREVO_API_KEY = 'k1';
    await sendMail(msg);
    assert.strictEqual(calls[0].url, 'https://api.brevo.com/v3/smtp/email');
    assert.strictEqual(calls[0].opt.headers['api-key'], 'k1');
    assert.strictEqual(JSON.parse(calls[0].opt.body).sender.email, 'me@example.com');
  });
  await check('Resend: Bearer-токен и поле from', async () => {
    reset(); process.env.RESEND_API_KEY = 'k2';
    await sendMail(msg);
    assert.strictEqual(calls[0].url, 'https://api.resend.com/emails');
    assert.strictEqual(calls[0].opt.headers.Authorization, 'Bearer k2');
    assert.match(JSON.parse(calls[0].opt.body).from, /<me@example.com>$/);
  });
  await check('если заданы оба ключа — используется Brevo', async () => {
    reset(); process.env.BREVO_API_KEY = 'k1'; process.env.RESEND_API_KEY = 'k2';
    await sendMail(msg);
    assert.match(calls[0].url, /brevo/);
  });
  await check('нет провайдера -> понятная ошибка', async () => {
    reset();
    await assert.rejects(() => sendMail(msg), /No mail provider configured/);
  });
  await check('нет MAIL_FROM_EMAIL -> ошибка', async () => {
    reset(); delete process.env.MAIL_FROM_EMAIL; process.env.BREVO_API_KEY = 'k1';
    await assert.rejects(() => sendMail(msg), /MAIL_FROM_EMAIL/);
  });
  await check('ответ API с ошибкой пробрасывается с текстом', async () => {
    reset(); process.env.BREVO_API_KEY = 'k1';
    global.fetch = async () => ({ ok: false, status: 400, text: async () => 'sender invalid' });
    await assert.rejects(() => sendMail(msg), /Brevo responded 400: sender invalid/);
  });
  summary();
})();
