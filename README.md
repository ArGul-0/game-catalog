# Каталог игр
_Курсовая работа "Проектирование и разработка веб-приложений"._ 

HTML + CSS + JavaScript + Firebase.

Проект на **Versel** - https://game-catalog-eight.vercel.app/

## Запуск
1. Firebase Console -> создать проект -> Authentication -> Sign-in method -> включить Email/Password.
2. Firestore Database -> создать базу -> вкладка Rules -> вставить содержимое `firestore.rules` (заменить email администратора) -> Publish.
3. Project settings -> Your apps -> Web -> скопировать `firebaseConfig` в `js/firebase.js`, затем указать `ADMIN_EMAIL`.
4. Зарегистрировать на сайте аккаунт с адресом ADMIN_EMAIL - он получит доступ к admin.html.
5. Открыть через Live Server (VS Code).
6. Authentication -> Settings -> Authorized domains -> добавить домен деплоя (Vercel/Netlify/GitHub Pages).

## Структура
index.html, admin.html, css/style.css, js/firebase.js, js/script.js, js/admin.js, firestore.rules
