const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();

exports.sendNewStudentNotification = functions.database
  .ref('/students/{studentId}')
  .onCreate(async (snapshot, context) => {
    const student = snapshot.val();
    const studentName = student.name || 'Новый студент';

    // Получаем все сохранённые FCM-токены
    const tokensSnapshot = await admin.database().ref('/fcmTokens').once('value');
    const tokensObj = tokensSnapshot.val() || {};
    const tokens = Object.keys(tokensObj);

    if (tokens.length === 0) {
      console.log('Нет токенов для отправки');
      return null;
    }

    const message = {
      notification: {
        title: 'Новый студент',
        body: `Добавлен студент: ${studentName}`
      },
      tokens: tokens
    };

    // Отправляем уведомление (максимум 500 токенов за раз)
    const response = await admin.messaging().sendMulticast(message);
    console.log(`Отправлено: ${response.successCount}, ошибок: ${response.failureCount}`);
    return null;
  });
