import type { ReminderRule } from '../types/pocko';

let registration: Promise<ServiceWorkerRegistration> | undefined;

function pockoRoot() {
  return new URL(import.meta.env.BASE_URL, window.location.origin);
}

export function registerPockoWorker() {
  registration ??= navigator.serviceWorker.register(new URL('reminder-notifications.js', pockoRoot())).catch((error: unknown) => {
    registration = undefined;
    throw error;
  });
  return registration;
}

export async function showReminderNotification(rule: ReminderRule, tag: string) {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;

  const root = pockoRoot();
  const url = new URL(root);
  if (rule.kind === 'saving_lunch') url.searchParams.set('habit', 'lunch');
  const title = `Pocko · ${rule.title}`;
  const options: NotificationOptions = {
    body: rule.message, icon: new URL('pocko-192.png', root).href, tag, data: { url: url.href },
  };

  try {
    if ('serviceWorker' in navigator) {
      const worker = await registerPockoWorker();
      const ready = worker.active ? worker : await navigator.serviceWorker.ready;
      await ready.showNotification(title, options);
      return;
    }
  } catch {
    // Try a page notification if the service worker is unavailable.
  }

  try {
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      if (rule.kind === 'saving_lunch') window.location.assign(url);
      notification.close();
    };
  } catch {
    // The app banner remains available when the browser cannot show a notification.
  }
}
