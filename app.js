import { initializeApp } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js";
import { getDatabase, ref, push, set, onValue } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-database.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-analytics.js";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  GithubAuthProvider,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

// Конфигурация проекта college-13be5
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

try {
  getAnalytics(app);
} catch (e) {
  console.warn("Analytics:", e);
}

const database = getDatabase(app);
const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
const githubProvider = new GithubAuthProvider();

const studentsRef = ref(database, "students");

// =======================
// БЛОК АВТОРИЗАЦИИ
// =======================
const authBox = document.getElementById("auth-box");
const authStatus = document.getElementById("auth-status");

// GitHub-кнопка (уже есть в HTML)
let githubBtn = document.getElementById("github-login");
if (!githubBtn && authBox) {
  githubBtn = document.createElement("button");
  githubBtn.id = "github-login";
  githubBtn.type = "button";
  githubBtn.textContent = "Войти через GitHub";
  authBox.appendChild(githubBtn);
}

// Google-кнопка (если нет в HTML — создаём автоматически)
let googleBtn = document.getElementById("google-login");
if (!googleBtn && authBox) {
  googleBtn = document.createElement("button");
  googleBtn.id = "google-login";
  googleBtn.type = "button";
  googleBtn.textContent = "Войти через Google";
  authBox.insertBefore(googleBtn, githubBtn);
}

// Кнопка выхода (создаётся динамически)
let logoutBtn = document.getElementById("logout-btn");
if (!logoutBtn && authBox) {
  logoutBtn = document.createElement("button");
  logoutBtn.id = "logout-btn";
  logoutBtn.type = "button";
  logoutBtn.textContent = "Выйти";
  logoutBtn.style.display = "none";
  authBox.appendChild(logoutBtn);
}

let busy = false;

async function signIn(provider) {
  if (busy) return;
  busy = true;
  googleBtn.disabled = true;
  githubBtn.disabled = true;

  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.error("Ошибка авторизации:", error);
    alert("Не удалось войти: " + error.message);
  } finally {
    busy = false;
    googleBtn.disabled = false;
    githubBtn.disabled = false;
  }
}

googleBtn?.addEventListener("click", () => signIn(googleProvider));
githubBtn?.addEventListener("click", () => signIn(githubProvider));

logoutBtn?.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Ошибка выхода:", error);
  }
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    googleBtn.style.display = "none";
    githubBtn.style.display = "none";
    logoutBtn.style.display = "inline-block";
    authStatus.textContent = `Вы вошли как ${user.displayName || user.email || user.uid}`;
  } else {
    googleBtn.style.display = "inline-block";
    githubBtn.style.display = "inline-block";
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
      console.log("Insert success!");
    })
    .catch((error) => {
      console.error("Database write error:", error);
      alert("Не удалось сохранить: " + error.message);
    });
});

// =======================
// ОТОБРАЖЕНИЕ СПИСКА (realtime)
// =======================
const displayElement = document.getElementById("student-display");

onValue(
  studentsRef,
  (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      displayElement.textContent = "Студентов нет.";
      return;
    }

    const html = Object.entries(data)
      .map(([key, s]) => `
        <div class="student">
          <p><strong>Имя:</strong> ${s.name ?? "-"}</p>
          <p><strong>Специальность:</strong> ${s.major ?? "-"}</p>
          <p><strong>Год выпуска:</strong> ${s.gradYear ?? "-"}</p>
        </div>
        <hr>
      `)
      .join("");

    displayElement.innerHTML = html;
  },
  (error) => {
    console.error("Ошибка чтения:", error);
    displayElement.textContent = "Ошибка загрузки данных.";
  }
);
