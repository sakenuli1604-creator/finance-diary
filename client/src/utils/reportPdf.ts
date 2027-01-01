// PDF отчёта без диалога печати: window.print() в установленном на телефон приложении часто молча не срабатывает.
// Страницы рисуются на canvas (кириллица и эмодзи — системными шрифтами), а PDF собирается из JPEG вручную,
// поэтому не нужны ни библиотеки, ни файлы шрифтов.

export type ReportBlock =
  | { type: 'title'; text: string }
  | { type: 'heading'; text: string }
  // первая колонка растягивается, остальные прижаты вправо
  | { type: 'row'; cells: string[]; bold?: boolean };

// A4 при ~150 dpi
const W = 1240;
const H = 1754;
const MARGIN = 90;
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif';

const fit = (ctx: CanvasRenderingContext2D, text: string, width: number): string => {
  if (ctx.measureText(text).width <= width) return text;
  const chars = Array.from(text);
  while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
  return chars.join('') + '…';
};

const renderPages = (blocks: ReportBlock[]): Uint8Array[] => {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const pages: Uint8Array[] = [];
  let y = MARGIN;

  const clear = () => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'top';
    y = MARGIN;
  };
  const flush = () => {
    const binary = atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
    pages.push(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  };
  clear();

  for (const block of blocks) {
    const height = block.type === 'title' ? 84 : block.type === 'heading' ? 84 : 46;
    // заголовок раздела не оставляем один внизу страницы
    const needed = block.type === 'heading' ? height + 92 : height;
    if (y + needed > H - MARGIN) {
      flush();
      clear();
    }

    ctx.fillStyle = '#111827';
    ctx.textAlign = 'left';
    if (block.type === 'title') {
      ctx.font = `bold 44px ${FONT}`;
      ctx.fillText(fit(ctx, block.text, W - MARGIN * 2), MARGIN, y);
    } else if (block.type === 'heading') {
      ctx.font = `bold 32px ${FONT}`;
      ctx.fillText(fit(ctx, block.text, W - MARGIN * 2), MARGIN, y + 30);
    } else {
      ctx.font = `${block.bold ? 'bold ' : ''}26px ${FONT}`;
      let right = W - MARGIN;
      ctx.textAlign = 'right';
      for (let i = block.cells.length - 1; i > 0; i--) {
        ctx.fillText(block.cells[i], right, y + 8);
        right -= Math.max(ctx.measureText(block.cells[i]).width, i === block.cells.length - 1 ? 220 : 90) + 30;
      }
      ctx.textAlign = 'left';
      ctx.fillText(fit(ctx, block.cells[0], right - MARGIN), MARGIN, y + 8);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(MARGIN, y + height - 2, W - MARGIN * 2, 1);
    }
    y += height;
  }
  flush();
  return pages;
};

// Минимальный PDF: на каждой странице одна картинка во весь лист A4 (595×842 pt)
export const pdfFromJpegs = (pages: Uint8Array[], width = W, height = H): Uint8Array => {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: () => void) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
    body();
    push('\nendobj\n');
  };

  push('%PDF-1.4\n');
  object(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  object(2, () =>
    push(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
  );
  pages.forEach((jpeg, i) => {
    const page = 3 + i * 3;
    const content = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
    object(page, () =>
      push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${page + 1} 0 R ` +
          `/Resources << /XObject << /Im0 ${page + 2} 0 R >> >> >>`
      )
    );
    object(page + 1, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    object(page + 2, () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB ` +
          `/BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
      );
      push(jpeg);
      push('\nendstream');
    });
  });

  const xref = length;
  const count = 3 + pages.length * 3;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const pdf = new Uint8Array(length);
  let position = 0;
  for (const chunk of chunks) {
    pdf.set(chunk, position);
    position += chunk.length;
  }
  return pdf;
};

const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

// На телефоне открываем «Поделиться» (сохранить в файлы, отправить), на компьютере — обычное скачивание
export const saveReportPdf = async (blocks: ReportBlock[], name: string): Promise<void> => {
  const blob = new Blob([pdfFromJpegs(renderPages(blocks)) as BlobPart], { type: 'application/pdf' });
  const file = new File([blob], name, { type: 'application/pdf' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error: any) {
      if (error?.name === 'AbortError') return; // пользователь сам закрыл окно
    }
  }
  download(blob, name);
};
