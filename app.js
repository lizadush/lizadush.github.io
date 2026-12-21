import { initializeApp } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js";
import { getDatabase, ref, push, set, onValue } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-database.js";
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

// ВСТАВЬ СЮДА СВОЙ VAPID-КЛЮЧ ИЗ FIREBASE CONSOLE:
// Project settings -> Cloud Messaging -> Web Push certificates -> Key pair
const VAPID_KEY = "BPSlbQmF81lEv2ao6en_g6FEeJuc5SOPLpzmLcBNoNeqJeCRyTQce2JrWW2eJpEEwJg8bBkOm0NnCOTIniQTXmo";

const app = initializeApp(firebaseConfig);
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
    await signOut(auth);
  } catch (error) {
    showError("Ошибка выхода:", error);
  }
});

// =======================
// PUSH-УВЕДОМЛЕНИЯ (FCM + Service Worker)
// =======================
let swRegistration = null;
let messaging = null;

// Кнопка включения уведомлений (создаётся сама, если её нет в HTML)
let notifyBtn = document.getElementById("notify-btn");
if (!notifyBtn && authBox) {
  notifyBtn = document.createElement("button");
  notifyBtn.id = "notify-btn";
  notifyBtn.type = "button";
  notifyBtn.className = "btn btn-github";
  notifyBtn.textContent = "Включить уведомления";
  authBox.appendChild(notifyBtn);
}

async function initServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    console.warn("Service Worker не поддерживается браузером");
    return null;
  }

  try {
    // Важно: относительный путь работает и в корне, и в /Flutter/ на GitHub Pages
    const swUrl = new URL("./firebase-messaging-sw.js", window.location.href).href;
    swRegistration = await navigator.serviceWorker.register(swUrl, { scope: "./" });
    console.log("Service Worker зарегистрирован:", swRegistration);
    return swRegistration;
  } catch (err) {
    console.error("Ошибка регистрации Service Worker:", err);
    return null;
  }
}

async function setupFCM() {
  clearError();

  if (!VAPID_KEY || VAPID_KEY.includes("ВСТАВЬ")) {
    showError("Не указан VAPID-ключ", {
      code: "missing-vapid-key",
      message: "Открой Firebase Console → Project settings → Cloud Messaging → Web Push certificates, сгенерируй ключ и вставь его в переменную VAPID_KEY в app.js"
    });
    return;
  }

  try {
    const supported = await isSupported();
    if (!supported) {
      throw new Error("FCM не поддерживается в этом браузере (попробуй Chrome/Edge без инкогнито).");
    }

    if (Notification.permission === "denied") {
      throw new Error("Уведомления запрещены в настройках браузера для этого сайта.");
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      throw new Error("Пользователь не разрешил уведомления.");
    }

    const reg = swRegistration || (await initServiceWorker());
    if (!reg) throw new Error("Service Worker не зарегистрирован.");

    messaging = messaging || getMessaging(app);

    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: reg
    });

    if (!token) throw new Error("Не удалось получить FCM-токен.");

    console.log("FCM Token:", token);

    // Сохраняем токен в Realtime Database
    await set(ref(database, `fcmTokens/${token}`), {
      token,
      updatedAt: Date.now(),
      userAgent: navigator.userAgent
    });

    if (notifyBtn) {
      notifyBtn.textContent = "Уведомления включены ✓";
      notifyBtn.disabled = true;
    }

    // Сообщения, когда вкладка открыта (на переднем плане)
    onMessage(messaging, (payload) => {
      console.log("FCM foreground message:", payload);
      const title = payload.notification?.title || "Новый студент";
      const body = payload.notification?.body || "В базу добавлен новый студент";
      showBrowserNotification(title, body);
    });
  } catch (error) {
    console.error("Ошибка настройки FCM:", error);
    showError("Push-уведомления не включены:", error);
  }
}

function showBrowserNotification(title, body) {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  if (swRegistration) {
    swRegistration.showNotification(title, {
      body,
      badge: "./favicon.png"
    }).catch(() => {
      new Notification(title, { body });
    });
  } else {
    new Notification(title, { body });
  }
}

notifyBtn?.addEventListener("click", setupFCM);

// Регистрируем SW при загрузке страницы (нужно для фоновых пушей)
initServiceWorker();

// =======================
// СОСТОЯНИЕ АВТОРИЗАЦИИ
// =======================
onAuthStateChanged(auth, (user) => {
  if (user) {
    googleBtn.style.display = "none";
    githubBtn.style.display = "none";
    logoutBtn.style.display = "inline-flex";
    authStatus.textContent = `Вы вошли как ${user.displayName || user.email || user.uid}`;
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

let knownKeys = null; // чтобы отличить начальную загрузку от нового студента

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

    // Проверка: появился ли новый ключ после первичной загрузки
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
