<!DOCTYPE html>
<html lang="ru">

<style>
  #auth-box {
    display: block !important;
    visibility: visible !important;
    opacity: 1 !important;
    margin: 20px 0 !important;
    position: relative !important;
    z-index: 9999 !important;
  }
  #github-login {
    display: inline-block !important;
    background: #24292e !important;
    color: #fff !important;
    border: none !important;
    padding: 10px 16px !important;
    border-radius: 6px !important;
    cursor: pointer !important;
    font-size: 14px !important;
  }
</style>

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
