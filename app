<!DOCTYPE html>
<html lang="ru">

<head>
  <meta charset="UTF-8">
  <title>Firebase — студенты</title>
  <link rel="stylesheet" href="css/demo.css">
</head>
<body>
  <h1>Firebase: студенты</h1>

  <!-- Кнопка входа через GitHub -->
  <div id="auth-box">
    <button id="github-login" type="button">Войти через GitHub</button>
    <span id="auth-status"></span>
  </div>

  <!-- Форма добавления -->
  <form id="student-form">
    <input id="name"     type="text"   placeholder="Имя"           required>
    <input id="major"    type="text"   placeholder="Специальность" required>
    <input id="gradYear" type="number" placeholder="Год выпуска"   required>
    <button type="submit">Добавить</button>
  </form>

  <!-- Список -->
  <div id="student-display">Загрузка…</div>

  <script type="module" src="js/firebase.js"></script>
</body>
</html>
