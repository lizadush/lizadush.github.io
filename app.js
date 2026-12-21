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

const app = initializeApp(firebaseConfig);
try { getAnalytics(app); } catch (e) { console.warn("Analytics:", e); }

const database = getDatabase(app);
const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const githubProvider = new GithubAuthProvider();

const studentsRef = ref(database, "students");

// Элементы
const googleBtn = document.getElementById("google-login");
const githubBtn = document.getElementById("github-login");
const logoutBtn = document.getElementById("logout-btn");
const authStatus = document.getElementById("auth-status");
const errorBox = document.getElementById("error-box");

function showError(title, error) {
  const code = error?.code || "";
  const msg = error?.message || String(error || "");
  errorBox.style.display = "block";
  errorBox.innerHTML = `<strong>${title}</strong><br>Код: <code>${code || "—"}</code><br>${msg}`;
  console.error(title, error);
}

function clearError() {
  errorBox.style.display = "none";
  errorBox.innerHTML = "";
}

// Обработка возврата после редиректа
getRedirectResult(auth)
  .then((result) => {
    if (result?.user) console.log("Вход через редирект выполнен:", result.user.email);
  })
  .catch((error) => {
    showError("Ошибка после редиректа:", error);
  });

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
    // Если попап заблокирован или закрыт — пробуем редирект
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

// Добавление студента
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

// Отображение
const displayElement = document.getElementById("student-display");
const countBadge = document.getElementById("count-badge");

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
      return;
    }

    const entries = Object.entries(data);
    countBadge.textContent = String(entries.length);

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
