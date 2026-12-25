// Посилання на Mini App з BotFather, напр. https://t.me/MyBot/games
const APP_LINK = "https://t.me/SimonUkraineBot/simon";

firebase.initializeApp({
  apiKey: "AIzaSyDcj91a0bDqvivhcr-3Ow6jjLOrDr6wm6I",
  authDomain: "hortytsia.firebaseapp.com",
  databaseURL: "https://hortytsia-default-rtdb.firebaseio.com",
  projectId: "hortytsia",
  appId: "1:405807124312:web:10262e10ff8756a33d1f2d"
});
const db = firebase.database();
const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();

let uid = tg?.initDataUnsafe?.user?.id;
if (!uid) uid = sessionStorage.uid || (sessionStorage.uid = "g" + Math.random().toString(36).slice(2,9));
uid = String(uid);
const myName = tg?.initDataUnsafe?.user?.first_name || "Гравець";
const GAMES = {ttt:"Хрестики-нулики", c4:"4 в ряд", sea:"Морський бій", domino:"Доміно", gom:"П’ять в ряд", rev:"Реверсі", rps:"Камінь-ножиці-папір", mem:"Знайди пару", pig:"Кубик «Свиня»", nim:"Сірники", bull:"Бики й корови", dots:"Квадрати"};
const ICONS = {ttt:"❌", c4:"🔴", sea:"🚢", domino:"🎲", gom:"⭐", rev:"⚫", rps:"✂️", mem:"🎁", pig:"🎲", nim:"🔥", bull:"🐂", dots:"🟦"};
const app = document.getElementById("app");
const user = tg?.initDataUnsafe?.user || {};
const self = {id:uid, name:myName, username:user.username || "", photo:user.photo_url || ""};
tg?.setHeaderColor?.("#07152e");
for (let i=0;i<30;i++) {
  const f = document.createElement("span");
  f.className = "snow"; f.textContent = "❄";
  f.style.cssText = `left:${Math.random()*100}vw;font-size:${8+Math.random()*14}px;opacity:${.2+Math.random()*.6};animation-duration:${6+Math.random()*9}s;animation-delay:-${Math.random()*15}s`;
  document.body.append(f);
}
