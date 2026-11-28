// 見た目の演出：パペル・ピカド（切り絵の旗）、紙吹雪、お祝いの画面、トースト、確認の窓
import {h} from "./core.js";
import {sfx} from "./sfx.js";

const COLORS = ["#E4007C", "#F2A900", "#00A6A6", "#7AC142", "#B34FA0", "#FF6B35"];

// 旗1枚（切り抜き模様は index.html の <defs> にある pp1〜pp3 のマスク）
export function flagSVG(color, cut = 1, w = 40) {
  return `<svg viewBox="0 0 40 52" width="${w}" height="${w * 1.3}" aria-hidden="true"><path mask="url(#pp${cut})" fill="${color}" d="M0 0h40v44l-3.3 6-3.4-6-3.3 6-3.4-6-3.3 6-3.3-6-3.4 6-3.3-6-3.4 6-3.3-6-3.4 6L0 44z"/></svg>`;
}

// 画面の上の旗の飾り。風で少し揺れる
export function banner(n = 12) {
  const row = h("div", {class: "picado", "aria-hidden": "true"});
  row.append(h("div", {class: "picado-string"}));
  for (let i = 0; i < n; i++) {
    row.append(h("div", {class: "flag", style: {animationDelay: `${(i % 5) * -0.7}s`, animationDuration: `${3 + (i % 3) * 0.6}s`}, html: flagSVG(COLORS[i % COLORS.length], (i % 3) + 1, 36)}));
  }
  return row;
}

// 正解の紙吹雪（小さな旗が舞う）
export function confetti(n = 24, origin) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) n = Math.min(n, 6);
  const layer = h("div", {class: "confetti", "aria-hidden": "true"});
  document.body.append(layer);
  const ox = origin ? origin.x : innerWidth / 2, oy = origin ? origin.y : innerHeight * 0.35;
  for (let i = 0; i < n; i++) {
    const p = h("div", {class: "bit", html: flagSVG(COLORS[i % COLORS.length], (i % 3) + 1, 14 + Math.random() * 12)});
    layer.append(p);
    const dx = (Math.random() - 0.5) * innerWidth * 0.9, up = -120 - Math.random() * 200, down = innerHeight * (0.5 + Math.random() * 0.5);
    const rot = (Math.random() - 0.5) * 720;
    p.style.left = ox + "px"; p.style.top = oy + "px";
    p.animate([
      {transform: "translate(0,0) rotate(0deg)", opacity: 1},
      {transform: `translate(${dx * 0.6}px,${up}px) rotate(${rot * 0.4}deg)`, opacity: 1, offset: 0.3},
      {transform: `translate(${dx}px,${down}px) rotate(${rot}deg)`, opacity: 0},
    ], {duration: 1600 + Math.random() * 900, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards"});
  }
  setTimeout(() => layer.remove(), 2700);
}

// 画面いっぱいのお祝い（ランクアップ・レベルが開いた・バッジ）
const queue = [];
let showing = false;
export function celebrate({emoji = "🎉", title, sub, big = false}) {
  queue.push({emoji, title, sub, big});
  if (!showing) next();
}
function next() {
  const c = queue.shift();
  if (!c) { showing = false; return; }
  showing = true;
  const close = () => { ov.classList.add("out"); setTimeout(() => { ov.remove(); next(); }, 250); };
  const ov = h("div", {class: "celebrate" + (c.big ? " big" : ""), role: "dialog", "aria-modal": "true", onclick: close},
    banner(10),
    h("div", {class: "cele-body"},
      h("div", {class: "cele-emoji"}, c.emoji),
      h("div", {class: "cele-title"}, c.title),
      c.sub ? h("div", {class: "cele-sub"}, c.sub) : null,
      h("button", {class: "btn main", type: "button"}, "¡Órale! つづける")));
  document.body.append(ov);
  c.big ? sfx.grande() : sfx.fanfare();
  confetti(c.big ? 70 : 36, {x: innerWidth / 2, y: innerHeight * 0.4});
  ov.querySelector("button").focus();
}

export function toast(text, kind = "") {
  let box = document.querySelector(".toasts");
  if (!box) { box = h("div", {class: "toasts", "aria-live": "polite"}); document.body.append(box); }
  const t = h("div", {class: "toast " + kind}, text);
  box.append(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, 2600);
}

// 確認の窓（ブラウザの confirm の代わり）
export function ask(title, body, yes = "はい", no = "やめる") {
  return new Promise(res => {
    const done = v => { ov.remove(); res(v); };
    const ov = h("div", {class: "modal", role: "dialog", "aria-modal": "true"},
      h("div", {class: "modal-box"},
        h("h3", null, title), body ? h("p", null, body) : null,
        h("div", {class: "row"},
          h("button", {class: "btn ghost", type: "button", onclick: () => done(false)}, no),
          h("button", {class: "btn main", type: "button", onclick: () => done(true)}, yes))));
    document.body.append(ov);
  });
}

// 「+10」が浮かび上がる
export function floatXP(n, near) {
  if (!n) return;
  const r = near ? near.getBoundingClientRect() : {left: innerWidth / 2, top: innerHeight / 2, width: 0};
  const e = h("div", {class: "floating-xp"}, `+${n} XP`);
  e.style.left = r.left + r.width / 2 - 40 + "px"; e.style.top = r.top - 10 + "px";
  document.body.append(e);
  e.animate([{transform: "translateY(0)", opacity: 1}, {transform: "translateY(-60px)", opacity: 0}], {duration: 1100, easing: "ease-out", fill: "forwards"});
  setTimeout(() => e.remove(), 1150);
}
