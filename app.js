import { initializeApp } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js";
import { getDatabase, ref, push, set, onValue } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-database.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-analytics.js";
import { getAuth, signInWithPopup, GithubAuthProvider, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

// Конфигурация твоего проекта college-13be5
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

// Auth + провайдер GitHub
const auth = getAuth(app);
const provider = new GithubAuthProvider();

// Узел как у тебя — students
const studentsRef = ref(database, 'students');

// --- ВХОД / ВЫХОД ---
const loginBtn = document.getElementById('github-login');
const authStatus = document.getElementById('auth-status');

let busy = false;
loginBtn.addEventListener('click', async () => {
  if (busy) return;
  busy = true;
  loginBtn.disabled = true;

  try {
    if (auth.currentUser) {
      await signOut(auth);
    } else {
      await signInWithPopup(auth, provider);
    }
  } catch (error) {
    console.error("Ошибка авторизации:", error);
    alert("Не удалось войти: " + error.message);
  } finally {
    busy = false;
    loginBtn.disabled = false;
  }
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    loginBtn.textContent = "Выйти";
    authStatus.textContent = `Вы вошли как ${user.displayName || user.email || user.uid}`;
  } else {
    loginBtn.textContent = "Войти через GitHub";
    authStatus.textContent = "";
  }
});

// --- INSERT ---
const form = document.getElementById('student-form');
form.addEventListener('submit', (e) => {
  e.preventDefault();

  const name = document.getElementById('name').value.trim();
  const major = document.getElementById('major').value.trim();
  const gradYear = Number(document.getElementById('gradYear').value);

  if (!name || !major || !gradYear) return;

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

// --- SELECT (realtime) ---
const displayElement = document.getElementById('student-display');

onValue(studentsRef, (snapshot) => {
  const data = snapshot.val();
  if (!data) {
    displayElement.textContent = "Студентов нет.";
    return;
  }

  const html = Object.entries(data).map(([key, s]) => `
    <div class="student">
      <p><strong>Имя:</strong> ${s.name ?? '-'}</p>
      <p><strong>Специальность:</strong> ${s.major ?? '-'}</p>
      <p><strong>Год выпуска:</strong> ${s.gradYear ?? '-'}</p>
    </div>
    <hr>
  `).join('');

  displayElement.innerHTML = html;
}, (error) => {
  console.error("Ошибка чтения:", error);
  displayElement.textContent = "Ошибка загрузки данных.";
});
