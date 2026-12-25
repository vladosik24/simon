function fleet(){
  const b = Array(100).fill(".");
  let id = 0;
  for (const len of [4,3,3,2,2,2,1,1,1,1]) {
    for (;;) {
      const h = Math.random() < .5;
      const x = Math.floor(Math.random() * (h ? 11-len : 10));
      const y = Math.floor(Math.random() * (h ? 10 : 11-len));
      const cells = [...Array(len)].map((_,i) => [x + (h?i:0), y + (h?0:i)]);
      const free = cells.every(([cx,cy]) => [-1,0,1].every(dx => [-1,0,1].every(dy => {
        const nx = cx+dx, ny = cy+dy;
        return nx<0 || nx>9 || ny<0 || ny>9 || b[ny*10+nx] === ".";
      })));
      if (!free) continue;
      cells.forEach(([cx,cy]) => b[cy*10+cx] = String(id));
      id++; break;
    }
  }
  return b.join("");
}
function fresh(game, turn){
  const s = {turn, win:-1};
  if (EXTRA[game]) Object.assign(s, EXTRA[game].fresh());
  if (game === "pig") { s.score = [0,0]; s.sum = 0; s.last = ""; }
  if (game === "nim") s.left = 21;
  if (game === "bull") { s.secret = [..."0123456789"].sort(() => Math.random()-.5).slice(0,4).join(""); s.log = ""; }
  if (game === "dots") s.board = ".".repeat(81);
  if (game === "domino") s.turn = 0;
  if (game === "ttt") s.board = ".".repeat(9);
  if (game === "c4") s.board = ".".repeat(42);
  if (game === "sea") { s.ships = [fleet(), fleet()]; s.shots = [".".repeat(100), ".".repeat(100)]; }
  if (game === "gom") s.board = ".".repeat(100);
  if (game === "rev") s.board = ".".repeat(27) + "10" + ".".repeat(6) + "01" + ".".repeat(27);
  if (game === "rps") { s.picks = "--"; s.score = [0,0]; s.last = ""; }
  if (game === "mem") {
    s.cards = ["🎅","🎄","⛄","🎁","🦌","⭐","🔔","🍪"].flatMap(e => [e,e]).sort(() => Math.random()-.5);
    s.found = ".".repeat(16); s.open = "";
  }
  return s;
}
function flips(b, i, me){
  if (b[i] !== ".") return [];
  const out = [];
  for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]) {
    const line = [];
    let x = i%8+dx, y = Math.floor(i/8)+dy;
    while (x>=0 && x<8 && y>=0 && y<8 && b[y*8+x] === String(1-me)) { line.push(y*8+x); x+=dx; y+=dy; }
    if (x>=0 && x<8 && y>=0 && y<8 && b[y*8+x] === String(me)) out.push(...line);
  }
  return out;
}
const count = (str,ch) => [...str].filter(c => c === ch).length;
const best = str => count(str,"0") === count(str,"1") ? 2 : count(str,"0") > count(str,"1") ? 0 : 1;

function lines(b, w, n){
  const h = b.length / w;
  for (let i=0;i<b.length;i++) {
    if (b[i] === ".") continue;
    const x = i%w, y = Math.floor(i/w);
    for (const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]) {
      let k = 1;
      while (k<n && x+dx*k>=0 && x+dx*k<w && y+dy*k<h && b[(y+dy*k)*w+x+dx*k] === b[i]) k++;
      if (k === n) return true;
    }
  }
  return false;
}
const put = (str,i,ch) => str.slice(0,i) + ch + str.slice(i+1);

function move(i){
  ref.transaction(room => {
    if (!room) return room;
    const me = room.p.findIndex(p => p.id === uid), s = room.s;
    if (EXTRA[room.game]) {
      if (me < 0 || room.p.length < 2 || s.win !== -1 || EXTRA[room.game].move(s, i, me) === false) return;
      return room;
    }
    if (room.game === "rps") {
      if (me < 0 || room.p.length < 2 || s.win !== -1 || s.picks[me] !== "-") return;
      s.picks = put(s.picks, me, String(i));
      if (!s.picks.includes("-")) {
        const a = +s.picks[0], b = +s.picks[1], icons = ["🪨","✂️","📄"];
        s.last = icons[a] + " проти " + icons[b];
        if (a !== b) { const w = (a+1)%3 === b ? 0 : 1; if (++s.score[w] === 3) s.win = w; }
        s.picks = "--";
      }
      return room;
    }
    if (room.p.length < 2 || s.turn !== me || s.win !== -1) return;
    if (room.game === "pig") {
      if (i === 0) {
        const d = 1 + Math.floor(Math.random()*6);
        s.last = "Випало " + d;
        if (d === 1) { s.sum = 0; s.turn = 1-me; } else s.sum += d;
      } else {
        s.score[me] += s.sum; s.sum = 0;
        if (s.score[me] >= 50) s.win = me; else s.turn = 1-me;
      }
    } else if (room.game === "nim") {
      if (i > s.left) return;
      s.left -= i;
      if (!s.left) s.win = 1-me; else s.turn = 1-me;
    } else if (room.game === "bull") {
      if (!/^\d{4}$/.test(i) || new Set(i).size < 4) return;
      const bulls = [...i].filter((d,k) => s.secret[k] === d).length;
      const cows = [...i].filter(d => s.secret.includes(d)).length - bulls;
      s.log += room.p[me].name.replace(/;/g,"") + ": " + i + " 🐂" + bulls + " 🐄" + cows + ";";
      if (bulls === 4) s.win = me; else s.turn = 1-me;
    } else if (room.game === "dots") {
      const x = i%9, y = Math.floor(i/9);
      if ((x+y)%2 === 0 || s.board[i] !== ".") return;
      s.board = put(s.board, i, String(me));
      let got = false;
      for (let by=1;by<9;by+=2) for (let bx=1;bx<9;bx+=2) {
        const c = by*9+bx;
        if (s.board[c] === "." && [c-1,c+1,c-9,c+9].every(j => s.board[j] !== ".")) { s.board = put(s.board, c, String(me)); got = true; }
      }
      const boxes = [...s.board].filter((_,j) => (j%9)%2 && Math.floor(j/9)%2);
      if (!boxes.includes(".")) s.win = best(boxes.join(""));
      else if (!got) s.turn = 1-me;
    } else if (room.game === "rev") {
      const f = flips(s.board, i, me);
      if (!f.length) return;
      [i, ...f].forEach(j => s.board = put(s.board, j, String(me)));
      const can = p => [...s.board].some((_,j) => flips(s.board, j, p).length);
      if (can(1-me)) s.turn = 1-me;
      else if (!can(me)) s.win = best(s.board);
    } else if (room.game === "mem") {
      let open = s.open ? s.open.split(",").map(Number) : [];
      if (open.length === 2) open = [];
      if (s.found[i] !== "." || open.includes(i)) return;
      open.push(i);
      s.open = open.join(",");
      if (open.length === 2) {
        const [a,b] = open;
        if (s.cards[a] === s.cards[b]) {
          s.found = put(put(s.found, a, String(me)), b, String(me));
          s.open = "";
          if (!s.found.includes(".")) s.win = best(s.found);
        } else s.turn = 1-me;
      }
    } else if (room.game === "gom") {
      if (s.board[i] !== ".") return;
      s.board = put(s.board, i, String(me));
      if (lines(s.board, 10, 5)) s.win = me;
      else if (!s.board.includes(".")) s.win = 2;
      else s.turn = 1-me;
    } else if (room.game === "sea") {
      const foe = 1-me;
      if (s.shots[me][i] !== ".") return;
      const hit = s.ships[foe][i] !== ".";
      s.shots[me] = put(s.shots[me], i, hit ? "X" : "o");
      if (!hit) s.turn = foe;
      else if ([...s.ships[foe]].every((c,j) => c === "." || s.shots[me][j] === "X")) s.win = me;
    } else {
      let at = i;
      if (room.game === "c4") {
        at = 35 + i%7;
        while (at >= 0 && s.board[at] !== ".") at -= 7;
      }
      if (at < 0 || s.board[at] !== ".") return;
      s.board = put(s.board, at, String(me));
      const ttt = room.game === "ttt";
      if (lines(s.board, ttt?3:7, ttt?3:4)) s.win = me;
      else if (!s.board.includes(".")) s.win = 2;
      else s.turn = 1-me;
    }
    return room;
  });
}

// Доміно: кістка це дві цифри, руки та ланцюг зберігаються рядками
const list = x => x ? x.split(",") : [];
function deal(n){
  const d = [];
  for (let a=0;a<7;a++) for (let b=a;b<7;b++) d.push(""+a+b);
  for (let i=d.length-1;i>0;i--) { const j = Math.floor(Math.random()*(i+1)); [d[i],d[j]] = [d[j],d[i]]; }
  return {turn:Math.floor(Math.random()*n), win:-1, passes:0, chain:"",
    hands:[...Array(n)].map(() => d.splice(0,7).join(",")), pile:d.join(",")};
}
function fits(tile, chain){
  const c = list(chain);
  if (!c.length) return ["R"];
  const out = [];
  if (tile.includes(c[0][0])) out.push("L");
  if (tile.includes(c[c.length-1][1])) out.push("R");
  return out;
}
const flip = t => t[1] + t[0];
const pips = h => list(h).reduce((n,t) => n + +t[0] + +t[1], 0);
function domino(kind, tile, side){
  ref.transaction(room => {
    if (!room) return room;
    let action = kind;
    const s = room.s, me = room.p.findIndex(p => p.id === uid);
    if (s.turn !== me || s.win !== -1) return;
    const hand = list(s.hands[me]), chain = list(s.chain), pile = list(s.pile);
    if (action === "play") {
      if (!hand.includes(tile) || !fits(tile, s.chain).includes(side)) return;
      if (!chain.length) chain.push(tile);
      else if (side === "L") { const end = chain[0][0]; chain.unshift(tile[1] === end ? tile : flip(tile)); }
      else { const end = chain[chain.length-1][1]; chain.push(tile[0] === end ? tile : flip(tile)); }
      hand.splice(hand.indexOf(tile),1);
      s.passes = 0;
    } else if (pile.length) hand.push(pile.pop());
    else { s.passes++; action = "pass"; }
    s.hands[me] = hand.join(",");
    s.chain = chain.join(",");
    s.pile = pile.join(",");
    if (!hand.length) s.win = me;
    else if (s.passes >= room.p.length) {
      const score = s.hands.map(pips);
      s.win = score.indexOf(Math.min(...score));
    } else if (action !== "take") s.turn = (me+1) % room.p.length;
    return room;
  });
}
function renderDomino(room, me){
  const s = room.s;
  room.p.forEach((p,i) => app.append(card(p, "Кісток: " + list(s.hands[i]).length, s.win === -1 && s.turn === i)));
  if (s.win !== -1) app.append(el("p", s.win === me ? "🏆 Ти переміг!" : "🏆 Переміг " + room.p[s.win].name));
  const table = el("div", "", null, "chain");
  list(s.chain).forEach(t => table.append(el("span", t[0]+" | "+t[1], null, "tile")));
  const hand = el("div", "", null, "hand");
  const mine = list(s.hands[me]), myTurn = s.turn === me && s.win === -1;
  mine.forEach(t => fits(t, s.chain).forEach((side,_,all) => {
    const label = t[0]+" | "+t[1] + (all.length > 1 ? (side === "L" ? " ліворуч" : " праворуч") : "");
    const b = el("button", label, () => domino("play", t, side), "tile");
    b.disabled = !myTurn;
    hand.append(b);
  }));
  mine.filter(t => !fits(t, s.chain).length).forEach(t => {
    const b = el("button", t[0]+" | "+t[1], null, "tile");
    b.disabled = true;
    hand.append(b);
  });
  app.append(table, hand);
  if (myTurn && !mine.some(t => fits(t, s.chain).length))
    app.append(el("button", s.pile ? "Взяти з базару" : "Пропустити хід", () => domino("take")));
}
function start(){
  ref.transaction(r => {
    if (!r) return r;
    if (r.p.length < 2 || (r.s.hands && r.s.win === -1)) return;
    r.s = deal(r.p.length);
    return r;
  });
}

