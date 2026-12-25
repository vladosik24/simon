// Шашки, Дурень, Крокодил
const DIRS = [[1,1],[-1,1],[1,-1],[-1,-1]];
const side = c => c === "." ? -1 : "wW".includes(c) ? 0 : 1;
function steps(b, from){
  const c = b[from], me = side(c), king = c === c.toUpperCase(), out = [];
  for (const [dx,dy] of DIRS) {
    let x = from%8+dx, y = Math.floor(from/8)+dy, cap = -1;
    while (x>=0 && x<8 && y>=0 && y<8) {
      const j = y*8+x;
      if (b[j] !== ".") {
        if (side(b[j]) === me || cap >= 0) break;
        cap = j;
      } else {
        if (cap >= 0 || king || dy === (me ? 1 : -1)) out.push({to:j, cap});
        if (!king) break;
      }
      if (!king && (cap < 0 || cap !== j)) break;
      x += dx; y += dy;
    }
  }
  return out;
}
function legal(b, me, only){
  const all = [];
  for (let i=0;i<64;i++) if (side(b[i]) === me && (only < 0 || only === i)) steps(b,i).forEach(m => all.push({from:i, ...m}));
  const caps = all.filter(m => m.cap >= 0);
  return caps.length || only >= 0 ? caps : all;
}

const RANKS = "6789TJQKA";
const cardName = c => (c[0] === "T" ? "10" : c[0]) + c[1];
const pairs = t => list(t).map(p => p.split(":"));
const beats = (d,a,trump) => d[1] === a[1] ? RANKS.indexOf(d[0]) > RANKS.indexOf(a[0]) : d[1] === trump;
function refill(s, order){
  const deck = list(s.deck);
  for (const p of order) {
    const h = list(s.hands[p]);
    while (h.length < 6 && deck.length) h.push(deck.shift());
    s.hands[p] = h.join(",");
  }
  s.deck = deck.join(",");
}

const WORDS = ["кіт","сонце","будинок","ялинка","сніговик","риба","машина","квітка","літак","слон","гриб","корона","окуляри","ракета","піца","жираф","парасоля","замок"];
const shuffle = a => a.sort(() => Math.random()-.5);
function newWord(){
  const options = shuffle([...WORDS]).slice(0,6);
  return {word:options[Math.floor(Math.random()*6)], options:options.join(","), draw:""};
}

let sel = -1;
const EXTRA = {
  chk: {
    fresh(){
      return {from:-1, board:[...Array(64)].map((_,i) => (i%8 + Math.floor(i/8))%2 === 0 ? "." : i < 24 ? "b" : i >= 40 ? "w" : ".").join("")};
    },
    move(s, [from,to], me){
      if (s.turn !== me) return false;
      const m = legal(s.board, me, s.from).find(m => m.from === from && m.to === to);
      if (!m) return false;
      let c = s.board[from];
      if (Math.floor(to/8) === (me ? 7 : 0)) c = c.toUpperCase();
      s.board = put(put(s.board, from, "."), to, c);
      if (m.cap >= 0) {
        s.board = put(s.board, m.cap, ".");
        if (steps(s.board, to).some(n => n.cap >= 0)) { s.from = to; return; }
      }
      s.from = -1; s.turn = 1-me;
      if (!legal(s.board, 1-me, -1).length) s.win = me;
    },
    view(s, me){
      sel = s.from;
      const moves = s.turn === me && s.win === -1 ? legal(s.board, me, s.from) : [];
      const at = k => me === 1 ? 63-k : k;
      let cells;
      const mark = () => cells.forEach((b,k) => {
        const i = at(k);
        b.classList.toggle("sel", i === sel);
        b.classList.toggle("can", moves.some(m => m.from === sel && m.to === i));
      });
      const g = grid(8,64,(b,k) => {
        const i = at(k), c = s.board[i];
        b.className = (i%8 + Math.floor(i/8))%2 ? "dark" : "light";
        if (c !== ".") b.append(el("span", c === c.toUpperCase() ? "♛" : "", null, "man p" + side(c)));
        b.onclick = () => {
          if (moves.some(m => m.from === sel && m.to === i)) return move([sel,i]);
          if (moves.some(m => m.from === i)) { sel = i; mark(); }
        };
      }, "chk");
      cells = [...g.children];
      mark();
      app.append(el("p", "Твої шашки: " + (me ? "червоні" : "білі")), g);
    }
  },
  durak: {
    fresh(){
      const deck = shuffle([..."♠♥♦♣"].flatMap(u => [...RANKS].map(r => r+u)));
      const s = {deck:deck.join(","), trump:deck[35][1], hands:["",""], table:"", att:Math.random() < .5 ? 0 : 1};
      refill(s, [0,1]);
      s.turn = s.att;
      return s;
    },
    move(s, c, me){
      if (s.turn !== me) return false;
      const t = pairs(s.table), h = list(s.hands[me]), attack = me === s.att, open = t.find(p => !p[1]);
      if (c === "done" || c === "take") {
        if (!t.length || (c === "done") !== attack) return false;
        if (c === "take") s.hands[me] = h.concat(t.flat().filter(Boolean)).join(",");
        s.table = "";
        refill(s, [s.att, 1-s.att]);
        if (c === "done") s.att = 1-s.att;
        s.turn = s.att;
      } else {
        if (!h.includes(c)) return false;
        if (attack) {
          if (t.length >= 6 || (t.length && !t.flat().some(x => x && x[0] === c[0]))) return false;
          t.push([c,""]);
        } else {
          if (!open || !beats(c, open[0], s.trump)) return false;
          open[1] = c;
        }
        h.splice(h.indexOf(c),1);
        s.hands[me] = h.join(",");
        s.table = t.map(p => p.join(":")).join(",");
        s.turn = 1-me;
      }
      if (!s.deck) {
        const empty = [0,1].filter(p => !s.hands[p]);
        if (empty.length) s.win = empty.length === 2 ? 2 : empty[0];
      }
    },
    view(s, me){
      const face = c => el("span", cardName(c), null, "pc" + ("♥♦".includes(c[1]) ? " redc" : ""));
      const table = el("div", "", null, "chain");
      pairs(s.table).forEach(([a,d]) => {
        const box = el("div", "", null, "pair");
        box.append(face(a));
        if (d) box.append(face(d));
        table.append(box);
      });
      const hand = el("div", "", null, "hand");
      list(s.hands[me]).forEach(c => {
        const b = face(c);
        b.onclick = () => move(c);
        hand.append(b);
      });
      app.append(el("p", "Козир " + s.trump + " · у колоді " + list(s.deck).length + " · у суперника " + list(s.hands[1-me]).length), table, hand);
      if (s.turn === me && s.table && s.win === -1)
        app.append(el("button", me === s.att ? "✅ Бито" : "🤲 Беру", () => move(me === s.att ? "done" : "take")));
    }
  },
  croc: {
    fresh(){ return {score:[0,0], last:"", ...newWord()}; },
    move(s, a, me){
      if (a.line) {
        if (s.turn !== me) return false;
        s.draw += a.line + ";";
      } else {
        if (s.turn === me) return false;
        const ok = a.guess === s.word;
        if (ok) s.score[me]++;
        s.last = (ok ? "✅ Вгадано: " : "❌ Не вгадано: ") + s.word;
        if (s.score[me] >= 5) s.win = me;
        else { s.turn = me; Object.assign(s, newWord()); }
      }
    },
    view(s, me){
      const drawer = s.turn === me && s.win === -1;
      const cv = el("canvas");
      cv.width = cv.height = 300;
      const x = cv.getContext("2d");
      x.lineWidth = 4; x.lineCap = x.lineJoin = "round"; x.strokeStyle = "#07152e";
      const path = a => { x.beginPath(); x.moveTo(a[0],a[1]); for (let i=2;i<a.length;i+=2) x.lineTo(a[i],a[i+1]); x.stroke(); };
      s.draw.split(";").filter(Boolean).forEach(l => path(l.split(",").map(Number)));
      let line = null;
      const point = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX-r.left)*300/r.width), Math.round((e.clientY-r.top)*300/r.height)]; };
      if (drawer) {
        cv.onpointerdown = e => { line = point(e); cv.setPointerCapture(e.pointerId); };
        cv.onpointermove = e => { if (line) { line.push(...point(e)); path(line.slice(-4)); } };
        cv.onpointerup = () => { if (line) move({line:line.join(",")}); line = null; };
      }
      app.append(el("p", "Рахунок " + s.score[0] + " : " + s.score[1] + " (до 5). " + s.last),
        el("h3", drawer ? "Намалюй: " + s.word : "Що малює суперник?"), cv);
      if (!drawer && s.win === -1) list(s.options).forEach(w => app.append(el("button", w, () => move({guess:w}), "opt")));
    }
  }
};
