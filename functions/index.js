const functions = require("firebase-functions/v1");
const admin = require("firebase-admin");

admin.initializeApp({
  databaseURL: "https://college-13be5-default-rtdb.firebaseio.com"
});

/**
 * 1. Триггер регистрации нового пользователя (первый вход через Google/GitHub)
 */
exports.sendWelcomePush = functions.auth.user().onCreate(async (user) => {
  const displayName = user.displayName || user.email || "Пользователь";
  console.log(`Новый пользователь: ${user.uid}, ${displayName}`);

  const tokensSnap = await admin.database().ref("/fcmTokens").once("value");
  const tokensObj = tokensSnap.val() || {};
  const allEntries = Object.entries(tokensObj);

  if (allEntries.length === 0) {
    console.log("Нет сохранённых FCM-токенов");
    return null;
  }

  // Сначала берём токены, которые ещё не привязаны к uid (сохранены перед входом),
  // или уже привязанные к этому пользователю
  let targetEntries = allEntries.filter(
    ([, v]) => !v.uid || v.uid === user.uid
  );

  // Если таких нет — отправляем всем
  if (targetEntries.length === 0) {
    targetEntries = allEntries;
  }

  const tokens = targetEntries.map(([token]) => token);

  const message = {
    notification: {
      title: "Добро пожаловать!",
      body: `Здравствуйте, ${displayName}! Вы успешно зарегистрированы.`
    },
    webpush: {
      notification: {
        icon: "./favicon.png"
      },
      fcmOptions: {
        link: "./"
      }
    },
    tokens
  };

  try {
    const response = await admin.messaging().sendEachForMulticast(message);
    console.log(`Welcome push: отправлено ${response.successCount}, ошибок ${response.failureCount}`);

    // Привязываем использованные токены к uid пользователя
    const updates = {};
    targetEntries.forEach(([token]) => {
      updates[`/fcmTokens/${token}/uid`] = user.uid;
    });
    updates[`/users/${user.uid}/fcmToken`] = tokens[0] || null;
    await admin.database().ref().update(updates);
  } catch (error) {
    console.error("Ошибка отправки welcome-push:", error);
  }

  return null;
});

/**
 * 2. Триггер добавления нового студента в /students
 */
exports.sendNewStudentPush = functions.database
  .ref("/students/{studentId}")
  .onCreate(async (snapshot, context) => {
    const student = snapshot.val() || {};
    const name = student.name || "Новый студент";
    const major = student.major ? ` (${student.major})` : "";

    const tokensSnap = await admin.database().ref("/fcmTokens").once("value");
    const tokensObj = tokensSnap.val() || {};
    const tokens = Object.keys(tokensObj);

    if (tokens.length === 0) {
      console.log("Нет токенов — push о студенте не отправлен");
      return null;
    }

    const message = {
      notification: {
        title: "Новый студент",
        body: `Добавлен: ${name}${major}`
      },
      webpush: {
        notification: {
          icon: "./favicon.png"
        }
      },
      tokens
    };

    try {
      const response = await admin.messaging().sendEachForMulticast(message);
      console.log(`Student push: отправлено ${response.successCount}, ошибок ${response.failureCount}`);

      // Удаляем невалидные токены
      const invalid = [];
      response.responses.forEach((resp, idx) => {
        if (!resp.success) invalid.push(tokens[idx]);
      });
      if (invalid.length > 0) {
        const updates = {};
        invalid.forEach((t) => (updates[`/fcmTokens/${t}`] = null));
        await admin.database().ref().update(updates);
      }
    } catch (error) {
      console.error("Ошибка отправки student-push:", error);
    }

    return null;
  });
