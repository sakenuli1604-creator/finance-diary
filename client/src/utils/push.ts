import api from '../api/axios';

export const pushSupported = (): boolean =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const keyToBytes = (base64url: string): Uint8Array => {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
};

export const getPublicKey = async (): Promise<string | null> =>
  (await api.get<{ publicKey: string | null }>('/push/key')).data.publicKey;

const currentSubscription = async (): Promise<PushSubscription | null> => {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
};

export const isPushEnabled = async (): Promise<boolean> =>
  pushSupported() && Notification.permission === 'granted' && !!(await currentSubscription());

export const enablePush = async (publicKey: string): Promise<void> => {
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('Разрешите уведомления для этого сайта в настройках браузера');
  }
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) throw new Error('Приложение ещё загружается. Обновите страницу и попробуйте снова.');
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyToBytes(publicKey) as BufferSource,
  });
  await api.post('/push/subscribe', subscription.toJSON());
};

// Отписывает это устройство. Используется и при выходе из аккаунта, поэтому не бросает
export const disablePush = async (): Promise<void> => {
  const token = localStorage.getItem('token');
  try {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await api
      .post(
        '/push/unsubscribe',
        { endpoint: subscription.endpoint },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      )
      .catch(() => undefined);
    await subscription.unsubscribe();
  } catch (error) {
    console.error('Failed to disable push:', error);
  }
};
