let ref = null, code = "";

function el(tag, text, onclick, cls){
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (onclick) e.onclick = onclick;
  if (cls) e.className = cls;
  return e;
}
const fail = e => alert("Помилка Firebase: " + e.message);

function avatar(p){
  if (!p.photo) return el("span", p.name[0], null, "ava");
  const i = el("img", "", null, "ava");
  i.src = p.photo; i.alt = p.name;
  return i;
}
function card(p, note, turn){
  const c = el("div", "", p.username ? () => tg?.openTelegramLink("https://t.me/" + p.username) : null, "who" + (turn ? " turn" : ""));
  const t = el("div", p.name);
  t.append(el("small", note || (p.username ? "@" + p.username : "Гравець")));
  c.append(avatar(p), t);
  return c;
}
let roomsRef = null;
function watchRooms(box){
  roomsRef = db.ref("rooms").orderByChild("t").limitToLast(30);
  roomsRef.on("value", snap => {
    const found = [];
    snap.forEach(c => {
      const r = c.val(), mine = r.p?.some(p => p.id === uid);
      const max = r.game === "domino" ? 4 : 2;
      if (!r.p || !GAMES[r.game] || Date.now() - r.t > 6*3600e3) return;
      if (!mine && (r.p.length >= max || r.s?.hands)) return;
      found.unshift(el("button", ICONS[r.game] + " " + GAMES[r.game] + " · " + r.p[0].name + " · " + r.p.length + "/" + max + (mine ? " · повернутися" : ""), () => join(c.key).catch(fail)));
    });
    box.replaceChildren(el("h3","Відкриті кімнати"), ...(found.length ? found : [el("p","Поки порожньо. Створи кімнату командою в боті.")]));
  }, fail);
}
function stopRooms(){ roomsRef?.off(); roomsRef = null; }
async function leave(){
  const r = ref;
  r.off();
  await r.transaction(room => {
    if (!room) return room;
    if (!room.p.some(p => p.id === uid)) return;
    room.p = room.p.filter(p => p.id !== uid);
    if (!room.p.length) return null;
    room.s = fresh(room.game, 0);
    return room;
  });
  home();
}
function home(){
  if (ref) ref.off();
  ref = null;
  stopRooms();
  const rooms = el("div");
  const logo = el("img", "", null, "logo");
  logo.src = "logo.jpg"; logo.alt = "Simon";
  const input = el("input");
  input.placeholder = "Код кімнати";
  app.replaceChildren(logo, el("h1","Зимові ігри з друзями"),
    card(self, "🏆 Перемог на цьому пристрої: " + (localStorage.wins || 0)),
    el("p","Нову гру запускай командою в боті, напр. !доміно"), input, el("button","🔑 Приєднатися за кодом", () => join(input.value).catch(fail)), rooms);
  watchRooms(rooms);
}
async function create(game){
  const c = Math.random().toString(36).slice(2,8).toUpperCase();
  await enter(c, game);
}
async function join(c){
  c = c.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(c)) return alert("Перевір код кімнати");
  if (!(await db.ref("rooms/"+c).get()).exists()) return alert("Такої кімнати немає");
  await enter(c);
}
async function enter(c, game){
  const r = db.ref("rooms/"+c);
  const res = await r.transaction(room => {
    if (!room) return game ? {game, p:[self], s:fresh(game,0), t:firebase.database.ServerValue.TIMESTAMP} : room;
    if (!room.p.some(p => p.id === uid)) {
      const dom = room.game === "domino";
      if (room.p.length >= (dom ? 4 : 2) || (dom && room.s.hands)) return;
      room.p.push(self);
    }
    return room;
  });
  if (!res.snapshot.val()?.p.some(p => p.id === uid)) return alert("Кімната вже зайнята або гра почалась");
  open(c);
}
function open(c){
  stopRooms();
  ref?.off();
  code = c;
  ref = db.ref("rooms/"+c);
  ref.on("value", snap => snap.exists() ? render(snap.val()) : home(), fail);
}

function grid(cols, count, paint, cls){
  const g = el("div", "", null, "grid " + cls);
  g.style.gridTemplateColumns = `repeat(${cols},1fr)`;
  for (let i=0;i<count;i++) {
    const b = el("button");
    paint(b,i);
    g.append(b);
  }
  return g;
}

function invite(){
  if (!APP_LINK) return navigator.clipboard?.writeText(code).then(() => alert("Код скопійовано"));
  const url = "https://t.me/share/url?url=" + encodeURIComponent(APP_LINK + "?startapp=" + code);
  tg ? tg.openTelegramLink(url) : window.open(url);
}

function render(room){
  const me = room.p.findIndex(p => p.id === uid), s = room.s;
  app.replaceChildren(el("h1", GAMES[room.game]));
  const dom = room.game === "domino";
  if (dom ? !s.hands : room.p.length < 2) {
    app.append(el("div", code, () => navigator.clipboard?.writeText(code), "code"), el("p","Натисни код, щоб скопіювати"));
    room.p.forEach((p,i) => app.append(card(p, i ? "" : "👑 Господар кімнати")));
    app.append(el("p", dom ? "Гравців: " + room.p.length + " з 4" : "Чекаємо на друга"), el("button","Запросити друга", invite));
    if (dom && me === 0 && room.p.length > 1) app.append(el("button","Почати гру", start));
  } else if (dom) {
    renderDomino(room, me);
    if (s.win !== -1) app.append(el("button","Зіграти ще", start));
  } else {
    let status = s.turn === me ? "Твій хід" : "Ходить " + room.p[s.turn].name;
    if (s.win !== -1) status = s.win === 2 ? "Нічия" : s.win === me ? "Ти переміг!" : "Переміг " + room.p[s.win].name;
    room.p.forEach((p,i) => app.append(card(p, room.game === "rps" ? "Очки: " + s.score[i] : "", room.game !== "rps" && s.win === -1 && s.turn === i)));
    if (room.game === "rps" && s.win === -1) status = s.picks[me] === "-" ? "Обирай! До 3 перемог" : "Чекаємо суперника…";
    app.append(el("h3", status));
    const key = "won_" + code + (s.board || s.found || s.last || s.shots?.join(""));
    if (s.win === me && !localStorage[key]) { localStorage[key] = 1; localStorage.wins = +(localStorage.wins || 0) + 1; tg?.HapticFeedback?.notificationOccurred("success"); }
    if (EXTRA[room.game]) EXTRA[room.game].view(s, me);
    else if (room.game === "sea") {
      app.append(el("p","Поле суперника"), grid(10,100,(b,i) => {
        const v = s.shots[me][i];
        if (v === "X") b.className = "hit";
        b.textContent = v === "X" ? "✕" : v === "o" ? "•" : "";
        b.onclick = () => move(i);
      },"sea"), el("p","Твій флот"), grid(10,100,(b,i) => {
        const v = s.shots[1-me][i];
        if (s.ships[me][i] !== ".") b.className = v === "X" ? "hit" : "ship";
        b.textContent = v === "X" ? "✕" : v === "o" ? "•" : "";
      },"sea"));
    } else if (room.game === "pig") {
      app.append(el("p", "Рахунок: " + s.score[0] + " : " + s.score[1] + " (до 50)"), el("p", (s.last || "Кидай кубик") + ", за хід: " + s.sum),
        el("button","🎲 Кинути", () => move(0)), el("button","💰 Забрати очки", () => move(1)));
    } else if (room.game === "nim") {
      app.append(el("p", "🔥".repeat(s.left)), el("p","Хто бере останній, той програв"));
      [1,2,3].forEach(k => app.append(el("button","Взяти " + k, () => move(k))));
    } else if (room.game === "bull") {
      const inp = el("input");
      inp.placeholder = "4 різні цифри"; inp.inputMode = "numeric"; inp.maxLength = 4;
      app.append(inp, el("button","Перевірити", () => move(inp.value)));
      s.log.split(";").filter(Boolean).reverse().forEach(t => app.append(el("p",t)));
    } else if (room.game === "dots") {
      app.append(el("p", "Твій колір: " + (me === 0 ? "червоний" : "синій")), grid(9,81,(b,i) => {
        const v = s.board[i], x = i%9, y = Math.floor(i/9);
        if (x%2 === 0 && y%2 === 0) { b.textContent = "•"; return; }
        if (v !== ".") b.className = v === "0" ? "r" : "b";
        else if ((x+y)%2 === 0) b.style.visibility = "hidden";
        b.onclick = () => move(i);
      },"dots"));
    } else if (room.game === "rps") {
      if (s.last) app.append(el("p", "Минулий раунд: " + s.last));
      ["🪨 Камінь","✂️ Ножиці","📄 Папір"].forEach((t,i) => app.append(el("button", t, () => move(i))));
    } else if (room.game === "mem") {
      const open = s.open ? s.open.split(",").map(Number) : [];
      app.append(grid(4,16,(b,i) => {
        const f = s.found[i];
        b.textContent = f !== "." || open.includes(i) ? s.cards[i] : "❄";
        if (f !== ".") b.className = f === "0" ? "r" : "b";
        b.onclick = () => move(i);
      },"mem"));
    } else if (room.game === "gom" || room.game === "rev") {
      const n = room.game === "gom" ? 10 : 8;
      app.append(el("p", "Твій колір: " + (me === 0 ? "червоний" : "синій")), grid(n, n*n, (b,i) => {
        const v = s.board[i];
        if (v !== ".") b.className = v === "0" ? "r" : "b";
        else if (n === 8 && s.turn === me && flips(s.board,i,me).length) b.textContent = "·";
        b.onclick = () => move(i);
      }, room.game));
    } else if (room.game === "ttt") {
      app.append(grid(3,9,(b,i) => {
        const v = s.board[i];
        if (v !== ".") { b.textContent = v === "0" ? "✕" : "◯"; b.className = v === "0" ? "x" : "o"; }
        b.onclick = () => move(i);
      },"ttt"));
    } else {
      app.append(el("p","Твій колір: " + (me === 0 ? "червоний" : "синій")), grid(7,42,(b,i) => {
        const v = s.board[i];
        if (v !== ".") b.className = v === "0" ? "r" : "b";
        b.onclick = () => move(i);
      },"c4"));
    }
    if (s.win !== -1) app.append(el("button","Зіграти ще", () => ref.transaction(r => {
      if (!r) return r;
      if (r.s.win === -1) return;
      r.s = fresh(r.game, Math.random() < .5 ? 0 : 1);
      return r;
    })));
  }
  app.append(el("button","🚪 Вийти з кімнати", () => leave().catch(fail)));
}

home();
const param = tg?.initDataUnsafe?.start_param;
if (param) {
  const [a, b] = param.split("_");
  if (b && GAMES[a]) enter(b.toUpperCase(), a).catch(fail);
  else join(a).catch(fail);
}
