import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  set,
  update,
  onValue
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-database.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-analytics.js";
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  GithubAuthProvider,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";
import {
  getMessaging,
  getToken,
  onMessage,
  isSupported
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-messaging.js";

// =======================
// КОНФИГ FIREBASE
// =======================
const firebaseConfig = {
  apiKey: "AIzaSyDp3Dar0NzjYpnzKP3IhXq4NiJr7TSr2gQ",
  authDomain: "college-13be5.firebaseapp.com",
  databaseURL: "https://college-13be5-default-rtdb.firebaseio.com",
  projectId: "college-13be5",
  storageBucket: "college-13be5.firebasestorage.app",
  messagingSenderId: "406945749920",
  appId: "1:406945749920:web:28973883860d0d2b8b62c5",
  measurementId: "G-TQYYXF46QR"
};

const VAPID_KEY = "BPSlbQmF81lEv2ao6en_g6FEeJuc5SOPLpzmLcBNoNeqJeCRyTQce2JrWW2eJpEEwJg8bBkOm0NnCOTIniQTXmo";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

try { getAnalytics(app); } catch (e) { console.warn("Analytics:", e); }

const database = getDatabase(app);
const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
const githubProvider = new GithubAuthProvider();

const studentsRef = ref(database, "students");

// =======================
// ЭЛЕМЕНТЫ UI
// =======================
const authBox = document.getElementById("auth-box");
const googleBtn = document.getElementById("google-login");
const githubBtn = document.getElementById("github-login");
const notifyBtn = document.getElementById("notify-btn");
const logoutBtn = document.getElementById("logout-btn");
const authStatus = document.getElementById("auth-status");
const errorBox = document.getElementById("error-box");

function showError(title, error) {
  const code = error?.code || "";
  const msg = error?.message || String(error || "");
  if (errorBox) {
    errorBox.style.display = "block";
    errorBox.innerHTML = `<strong>${title}</strong><br>Код: <code>${code || "—"}</code><br>${msg}`;
  }
  console.error(title, error);
}

function clearError() {
  if (errorBox) {
    errorBox.style.display = "none";
    errorBox.innerHTML = "";
  }
}

// =======================
// SERVICE WORKER + FCM
// =======================
let swRegistration = null;
let messagingInstance = null;
let onMessageAttached = false;
let currentFcmToken = null;

async function initServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    console.warn("Service Worker не поддерживается браузером");
    return null;
  }

  try {
    const swUrl = new URL("./firebase-messaging-sw.js", window.location.href).href;
    swRegistration = await navigator.serviceWorker.register(swUrl, { scope: "./" });
    console.log("Service Worker зарегистрирован:", swRegistration);
    return swRegistration;
  } catch (err) {
    console.error("Ошибка регистрации Service Worker:", err);
    return null;
  }
}

/**
 * Получает FCM-токен и сохраняет его в /fcmTokens.
 * Если askPermission = true и разрешение ещё не выдано — запрашивает его.
 * Возвращает токен или null.
 */
async function ensureFcmToken(askPermission = true) {
  if (!VAPID_KEY || VAPID_KEY.includes("ВСТАВЬ")) {
    throw new Error("Не указан VAPID_KEY в app.js");
  }

  const supported = await isSupported();
  if (!supported) {
    console.warn("FCM не поддерживается в этом браузере");
    return null;
  }

  if (!("Notification" in window)) {
    console.warn("Notification API не поддерживается");
    return null;
  }

  if (Notification.permission === "denied") {
    console.warn("Уведомления запрещены в настройках браузера");
    return null;
  }

  if (Notification.permission === "default") {
    if (!askPermission) return null;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      console.warn("Пользователь не разрешил уведомления");
      return null;
    }
  }

  const reg = swRegistration || (await initServiceWorker());
  if (!reg) throw new Error("Service Worker не зарегистрирован");

  messagingInstance = messagingInstance || getMessaging(app);

  const token = await getToken(messagingInstance, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: reg
  });

  if (!token) return null;

  currentFcmToken = token;
  console.log("FCM Token:", token);

  // Сохраняем токен. uid = null, если пользователь ещё не вошёл.
  await set(ref(database, `fcmTokens/${token}`), {
    token,
    uid: auth.currentUser?.uid || null,
    updatedAt: Date.now(),
    userAgent: navigator.userAgent
  });

  // Если пользователь уже вошёл — привязываем токен к профилю
  if (auth.currentUser?.uid) {
    await update(ref(database, `users/${auth.currentUser.uid}`), {
      fcmToken: token
    });
  }

  // Подписываемся на foreground-сообщения один раз
  if (!onMessageAttached) {
    onMessageAttached = true;
    onMessage(messagingInstance, (payload) => {
      console.log("FCM foreground message:", payload);
      const title = payload.notification?.title || "Новое уведомление";
      const body = payload.notification?.body || "";
      showBrowserNotification(title, body);
    });
  }

  if (notifyBtn) {
    notifyBtn.textContent = "Уведомления включены ✓";
    notifyBtn.disabled = true;
  }

  return token;
}

function showBrowserNotification(title, body) {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  if (swRegistration) {
    swRegistration.showNotification(title, {
      body,
      icon: "./favicon.png"
    }).catch(() => {
      new Notification(title, { body, icon: "./favicon.png" });
    });
  } else {
    new Notification(title, { body, icon: "./favicon.png" });
  }
}

notifyBtn?.addEventListener("click", async () => {
  clearError();
  try {
    const token = await ensureFcmToken(true);
    if (!token) {
      showError("Уведомления не включены", {
        code: "permission-or-token",
        message: "Разрешение не выдано или не удалось получить FCM-токен."
      });
    }
  } catch (error) {
    showError("Ошибка настройки FCM:", error);
  }
});

// =======================
// АВТОРИЗАЦИЯ (Google / GitHub)
// =======================
getRedirectResult(auth)
  .then((result) => {
    if (result?.user) console.log("Вход через редирект выполнен:", result.user.email);
  })
  .catch((error) => showError("Ошибка после редиректа:", error));

let busy = false;

async function login(provider, providerName) {
  if (busy) return;
  busy = true;
  clearError();
  googleBtn.disabled = true;
  githubBtn.disabled = true;

  try {
    // ВАЖНО: сначала получаем и сохраняем FCM-токен в базу,
    // чтобы триггер auth.user().onCreate гарантированно нашёл токен.
    try {
      await ensureFcmToken(true);
    } catch (fcmError) {
      console.warn("Не удалось подготовить FCM перед входом:", fcmError);
    }

    await signInWithPopup(auth, provider);
  } catch (error) {
    const fallbackCodes = [
      "auth/popup-blocked",
      "auth/popup-closed-by-user",
      "auth/cancelled-popup-request",
      "auth/operation-not-supported-in-this-environment"
    ];

    if (fallbackCodes.includes(error?.code)) {
      try {
        await signInWithRedirect(auth, provider);
        return;
      } catch (redirectError) {
        showError(`${providerName}: не удался ни popup, ни redirect`, redirectError);
      }
    } else {
      showError(`${providerName}: вход не удался`, error);
      alert(`${providerName}: ${error.code || error.message}`);
    }
  } finally {
    busy = false;
    googleBtn.disabled = false;
    githubBtn.disabled = false;
  }
}

googleBtn.addEventListener("click", () => login(googleProvider, "Google"));
githubBtn.addEventListener("click", () => login(githubProvider, "GitHub"));

logoutBtn.addEventListener("click", async () => {
  clearError();
  try {
    if (currentFcmToken) {
      // Отвязываем токен от пользователя при выходе
      await update(ref(database, `fcmTokens/${currentFcmToken}`), {
        uid: null
      });
    }
    await signOut(auth);
  } catch (error) {
    showError("Ошибка выхода:", error);
  }
});

// =======================
// СОСТОЯНИЕ АВТОРИЗАЦИИ
// =======================
onAuthStateChanged(auth, async (user) => {
  if (user) {
    googleBtn.style.display = "none";
    githubBtn.style.display = "none";
    logoutBtn.style.display = "inline-flex";
    authStatus.textContent = `Вы вошли как ${user.displayName || user.email || user.uid}`;

    // Сохраняем/обновляем профиль пользователя в /users/{uid}
    try {
      await update(ref(database, `users/${user.uid}`), {
        uid: user.uid,
        displayName: user.displayName || null,
        email: user.email || null,
        photoURL: user.photoURL || null,
        lastLogin: Date.now()
      });

      if (currentFcmToken) {
        await update(ref(database, `fcmTokens/${currentFcmToken}`), {
          uid: user.uid
        });
        await update(ref(database, `users/${user.uid}`), {
          fcmToken: currentFcmToken
        });
      }
    } catch (e) {
      console.warn("Не удалось обновить профиль пользователя:", e);
    }

    // Если разрешение уже дано — обновим токен и привяжем к uid
    if ("Notification" in window && Notification.permission === "granted") {
      ensureFcmToken(false).catch((e) => console.warn("FCM auto-refresh:", e));
    }
  } else {
    googleBtn.style.display = "inline-flex";
    githubBtn.style.display = "inline-flex";
    logoutBtn.style.display = "none";
    authStatus.textContent = "";
  }
});

// =======================
// ДОБАВЛЕНИЕ СТУДЕНТА
// =======================
const form = document.getElementById("student-form");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  clearError();

  const name = document.getElementById("name").value.trim();
  const major = document.getElementById("major").value.trim();
  const gradYear = Number(document.getElementById("gradYear").value);

  if (!name || !major || !gradYear) {
    alert("Заполни все поля корректно.");
    return;
  }

  const newStudentRef = push(studentsRef);
  set(newStudentRef, { name, major, gradYear })
    .then(() => {
      form.reset();
    })
    .catch((error) => {
      showError("Ошибка записи в Firebase:", error);
    });
});

// =======================
// ОТОБРАЖЕНИЕ СПИСКА + ЛОКАЛЬНЫЙ FALLBACK-ПУШ
// =======================
const displayElement = document.getElementById("student-display");
const countBadge = document.getElementById("count-badge");

let knownKeys = null;

function escapeHtml(value) {
  return String(value ?? "-")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

onValue(
  studentsRef,
  (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      countBadge.textContent = "0";
      displayElement.innerHTML = `<div class="empty-state">Студентов пока нет.</div>`;
      knownKeys = new Set();
      return;
    }

    const entries = Object.entries(data);
    countBadge.textContent = String(entries.length);

    const currentKeys = new Set(entries.map(([k]) => k));
    if (knownKeys !== null) {
      for (const [k, s] of entries) {
        if (!knownKeys.has(k)) {
          showBrowserNotification(
            "Новый студент",
            `Добавлен студент: ${s.name ?? "Без имени"} (${s.major ?? "-"})`
          );
        }
      }
    }
    knownKeys = currentKeys;

    displayElement.innerHTML = entries
      .map(([, s]) => {
        const name = escapeHtml(s.name);
        const major = escapeHtml(s.major);
        const year = escapeHtml(s.gradYear);
        const initial = (s.name || "?").trim().charAt(0).toUpperCase();

        return `
          <div class="student-card">
            <div class="avatar">${escapeHtml(initial)}</div>
            <div class="student-info">
              <div class="student-name">${name}</div>
              <div class="student-meta">
                <span class="tag">${major}</span>
                <span class="tag">Выпуск: ${year}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join("");
  },
  (error) => {
    showError("Ошибка чтения из Firebase:", error);
    displayElement.innerHTML = `<div class="empty-state">Ошибка загрузки данных.</div>`;
  }
);

// Регистрируем Service Worker при загрузке страницы
initServiceWorker();

// Если разрешение уже было выдано ранее — тихо обновим токен
if ("Notification" in window && Notification.permission === "granted") {
  ensureFcmToken(false).catch((e) => console.warn("FCM init on load:", e));
}
