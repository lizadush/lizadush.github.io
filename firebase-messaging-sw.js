// firebase-messaging-sw.js
importScripts('https://www.gstatic.com/firebasejs/13.1.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.1.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyDp3Dar0NzjYpnzKP3IhXq4NiJr7TSr2gQ",
  authDomain: "college-13be5.firebaseapp.com",
  databaseURL: "https://college-13be5-default-rtdb.firebaseio.com",
  projectId: "college-13be5",
  storageBucket: "college-13be5.firebasestorage.app",
  messagingSenderId: "406945749920",
  appId: "1:406945749920:web:28973883860d0d2b8b62c5"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Background message:', payload);

  const notificationTitle = payload.notification?.title || 'Новый студент';
  const notificationOptions = {
    body: payload.notification?.body || 'В базу добавлен новый студент',
    icon: './favicon.png',
    data: payload.data || {}
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

// Клик по уведомлению — открыть/сфокусировать страницу
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./');
    })
  );
});
