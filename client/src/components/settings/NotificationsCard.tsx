import React, { useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { alertDialog } from '../../store/dialogStore';
import { pushSupported, getPublicKey, isPushEnabled, enablePush, disablePush } from '../../utils/push';

export const NotificationsCard: React.FC = () => {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const supported = pushSupported();

  useEffect(() => {
    if (!supported) return;
    Promise.all([getPublicKey(), isPushEnabled()])
      .then(([key, on]) => {
        setPublicKey(key);
        setEnabled(on);
        setLoaded(true);
      })
      .catch(() => undefined);
  }, [supported]);

  const toggle = async () => {
    setBusy(true);
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
      } else {
        await enablePush(publicKey!);
        setEnabled(true);
      }
    } catch (error: any) {
      alertDialog(error.response?.data?.message || error.message || 'Не удалось изменить уведомления');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-surface rounded-xl shadow-sm border border-line p-6 space-y-2">
      <h2 className="block text-sm font-medium text-secondary">Уведомления о бюджетах</h2>
      <p className="text-sm text-secondary">
        {!supported
          ? 'Этот браузер не поддерживает уведомления. На iPhone сначала добавьте приложение на экран «Домой».'
          : loaded && !publicKey
          ? 'Пока не настроены на сервере (нет ключей VAPID).'
          : 'Придут на это устройство, когда потрачено 80% и 100% лимита.'}
      </p>
      {supported && publicKey && (
        <Button variant={enabled ? 'secondary' : 'primary'} onClick={toggle} isLoading={busy}>
          {enabled ? 'Выключить' : 'Включить'}
        </Button>
      )}
    </div>
  );
};
