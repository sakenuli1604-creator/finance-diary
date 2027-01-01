// PDF отчёта собирается вручную — проверяем, что структура файла корректна
const { bundle } = require('./helpers/bundle');
const { assert, check, summary } = require('./helpers/assert');

(async () => {
  console.log('client/utils/reportPdf');
  const { pdfFromJpegs } = await bundle('client/src/utils/reportPdf.ts', 'reportPdf');

  await check('две страницы: заголовок, число страниц и таблица xref указывают на настоящие объекты', () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const text = Buffer.from(pdfFromJpegs([jpeg, jpeg])).toString('latin1');
    assert.ok(text.startsWith('%PDF-1.4'));
    assert.ok(text.includes('/Count 2'));
    assert.ok(text.trimEnd().endsWith('%%EOF'));
    const xref = Number(text.match(/startxref\n(\d+)/)[1]);
    assert.ok(text.slice(xref).startsWith('xref'));
    const offsets = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]));
    assert.strictEqual(offsets.length, 8);
    offsets.forEach((offset, i) => assert.ok(text.slice(offset).startsWith(`${i + 1} 0 obj`), `объект ${i + 1}`));
  });

  summary();
})();
