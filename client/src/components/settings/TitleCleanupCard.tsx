import React, { useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { alertDialog, confirmDialog } from '../../store/dialogStore';
import api from '../../api/axios';

interface Preview {
  count: number;
  samples: { before: string; after: string }[];
}

// Показывается, только если есть что чистить
export const TitleCleanupCard: React.FC = () => {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get<Preview>('/transactions/title-cleanup')
      .then((r) => setPreview(r.data))
      .catch(() => undefined);
  }, []);

  if (!preview || preview.count === 0) return null;

  const apply = async () => {
    const ok = await confirmDialog(
      `Убрать сумму из начала названия у ${preview.count} операций? Отменить будет нельзя — при сомнениях сначала сделайте экспорт.`,
      { confirmText: 'Убрать', danger: false }
    );
    if (!ok) return;
    setBusy(true);
    try {
      const { data } = await api.post<{ count: number }>('/transactions/title-cleanup');
      setPreview({ count: 0, samples: [] });
      alertDialog(`Обновлено названий: ${data.count}`);
    } catch {
      alertDialog('Не удалось обновить названия. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-surface rounded-xl shadow-sm border border-line p-6 space-y-3">
      <h2 className="font-semibold text-primary">Суммы в старых названиях</h2>
      <p className="text-sm text-secondary">Найдено операций: {preview.count}. Например:</p>
      <ul className="text-xs space-y-1">
        {preview.samples.map((s, i) => (
          <li key={i} className="text-secondary break-words">
            {s.before} → <span className="text-primary">{s.after}</span>
          </li>
        ))}
      </ul>
      <Button variant="secondary" onClick={apply} isLoading={busy}>
        Убрать суммы из названий
      </Button>
    </div>
  );
};
