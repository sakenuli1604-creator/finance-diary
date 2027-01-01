import webpush from 'web-push';
import { prisma } from '../lib/prisma';
import budgetService from './budgetService';

// Push-уведомления о бюджетах. Выключены, пока в окружении нет VAPID_PUBLIC_KEY и VAPID_PRIVATE_KEY.
const publicKey = () => process.env.VAPID_PUBLIC_KEY || '';
const enabled = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

// Адрес подписки присылает клиент, а сервер шлёт на него запросы — поэтому только известные push-сервисы браузеров
const PUSH_HOSTS = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com',
];

export const isAllowedEndpoint = (endpoint: unknown): endpoint is string => {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return false;
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === 'https:' &&
      !url.port &&
      PUSH_HOSTS.some((h) => (h.startsWith('.') ? url.hostname.endsWith(h) : url.hostname === h))
    );
  } catch {
    return false;
  }
};

class PushService {
  getPublicKey(): string | null {
    return enabled() ? publicKey() : null;
  }

  async subscribe(userId: string, sub: any) {
    const { endpoint, keys } = sub || {};
    if (!isAllowedEndpoint(endpoint) || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') {
      throw new Error('Invalid subscription');
    }
    const data = { userId, p256dh: keys.p256dh.slice(0, 200), auth: keys.auth.slice(0, 100) };
    // одно устройство — одна подписка; если на нём вошёл другой человек, она переходит к нему
    await prisma.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
  }

  async unsubscribe(userId: string, endpoint: unknown) {
    if (typeof endpoint !== 'string') return;
    await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
  }

  // Вызывается после добавления расходов. Никогда не бросает: уведомление не должно ломать операцию
  async notifyBudgets(userId: string): Promise<void> {
    if (!enabled()) return;
    try {
      const subs = await prisma.pushSubscription.findMany({ where: { userId } });
      if (subs.length === 0) return;

      const fresh: string[] = [];
      for (const alert of await budgetService.getAlerts(userId)) {
        const threshold = alert.isOverBudget || alert.percentage >= 100 ? 100 : 80;
        const key = `${alert.budgetId}:${threshold}:${new Date(alert.periodStart).toISOString()}`;
        // уникальный индекс: вторая такая запись не вставится, значит уведомление уже было
        const { count } = await prisma.budgetNotification.createMany({
          data: [{ userId, key }],
          skipDuplicates: true,
        });
        if (count === 0) continue;
        fresh.push(
          threshold === 100
            ? `🚨 «${alert.budgetName}»: лимит израсходован`
            : `⚠️ «${alert.budgetName}»: израсходовано ${Math.round(alert.percentage)}%`
        );
      }
      if (fresh.length === 0) return;

      webpush.setVapidDetails(
        process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
        publicKey(),
        process.env.VAPID_PRIVATE_KEY!
      );
      const payload = JSON.stringify({ title: 'Бюджет', body: fresh.join('\n'), url: '/budgets' });
      await Promise.all(
        subs.map(async (s) => {
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              payload,
              { TTL: 24 * 60 * 60, timeout: 10000 }
            );
          } catch (error: any) {
            // 404/410 — подписка больше не существует (приложение удалено, разрешение отозвано)
            if (error?.statusCode === 404 || error?.statusCode === 410) {
              await prisma.pushSubscription.deleteMany({ where: { id: s.id } });
            } else {
              console.error('[push] не удалось отправить:', error?.statusCode || error?.message);
            }
          }
        })
      );
    } catch (error) {
      console.error('[push] ошибка уведомления о бюджете:', error);
    }
  }
}

export default new PushService();
