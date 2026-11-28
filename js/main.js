// 画面の切り替えと、アプリ全体の準備
import {S, h, $, go, loadState, loadPacks, on, streakNow} from "./core.js";
import {banner, celebrate, toast} from "./fx.js";
import {pickVoice, onVoiceNote, stopSpeak, stopListen} from "./speech.js";
import {unlockAudio} from "./sfx.js";
import * as home from "./modes/home.js";
import * as loteria from "./modes/loteria.js";
import * as drill from "./modes/drill.js";
import * as listen from "./modes/listen.js";
import * as mision from "./modes/mision.js";
import * as historia from "./modes/historia.js";
import * as settings from "./modes/settings.js";

const ROUTES = {
  "": [home, "¡Habla Ya!", ""],
  loteria: [loteria, "Lotería", "フレーズカード"],
  review: [loteria, "Repaso", "今日の復習"],
  drill: [drill, "Arma la Frase", "型ドリル"],
  listen: [listen, "¿Qué Dijo?", "聞き取り"],
  mision: [mision, "Misión", "会話ミッション"],
  historia: [historia, "Mi Historia", "私の話"],
  settings: [settings, "Ajustes", "設定"],
  badges: [settings, "Insignias", "バッジ"],
};

let cleanup = null;


function topBar(name, title, sub) {
  const top = $("#top");
  top.innerHTML = "";
  top.append(banner(Math.max(8, Math.min(16, Math.floor(innerWidth / 44)))));
  const bar = h("div", {class: "bar"});
  if (name) bar.append(h("button", {class: "back", type: "button", "aria-label": "広場にもどる", onclick: () => go("")}, "←"));
  bar.append(h("div", {class: "title"}, title, sub ? h("small", null, sub) : null));
  bar.append(h("span", {class: "chip-stat", title: "連続日数（Racha）"}, "🔥", h("span", {id: "chipStreak"}, String(streakNow()))));
  bar.append(h("span", {class: "chip-stat", title: "経験値"}, "⭐", h("span", {id: "chipXP"}, String(S.xp))));
  top.append(bar);
}
export function refreshTop() { const r = parse(); topBar(r.name, ...ROUTES[r.name].slice(1)); }

// 大事なボタンを画面の下に置くため、上の飾り・案内を引いた高さを view にする
function fitView() {
  const used = $("#top").offsetHeight + ($("#voiceNote").hidden ? 0 : $("#voiceNote").offsetHeight + 16);
  $("#view").style.minHeight = `calc(100dvh - ${used}px)`;
}

function parse() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [name, ...rest] = raw.split("/");
  return {name: ROUTES[name] ? name : "", param: decodeURIComponent(rest.join("/") || "")};
}

function route() {
  if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
  stopSpeak(); stopListen();
  const {name, param} = parse();
  const [mod, title, sub] = ROUTES[name];
  topBar(name, title, sub);
  const view = $("#view");
  view.innerHTML = "";
  view.scrollTop = 0; window.scrollTo(0, 0);
  fitView();
  try { cleanup = mod.render(view, param, name) || null; }
  catch (e) { console.error(e); view.append(h("div", {class: "note"}, "表示でエラーが出ました: " + e.message)); }
}

async function start() {
  loadState();
  document.documentElement.dataset.theme = S.settings.theme || "";
  onVoiceNote(missing => { const n = $("#voiceNote"); let closed = false; try { closed = !!sessionStorage.getItem("hy-vn"); } catch (e) {} if (n) n.hidden = !missing || closed; fitView(); });
  $("#voiceNote").addEventListener("toggle", fitView);
  $("#voiceNote").addEventListener("click", e => { if (e.target.closest(".note-x")) setTimeout(fitView, 0); });
  pickVoice();
  try { await loadPacks(); }
  catch (e) {
    $("#view").innerHTML = "";
    $("#view").append(h("div", {class: "note"},
      h("b", null, "中身（packs）が読み込めませんでした。"), h("br"),
      location.protocol === "file:" ? "ファイルを直接開くと読み込めません。README の「パソコンで試す」の方法で開いてください。" : "ネットにつないで、もう一度開いてください。（" + e.message + "）"));
    return;
  }
  on("rankup", r => { celebrate({emoji: r.emoji, title: `¡${r.es}!`, sub: `ランクアップ！ あなたは「${r.ja}」になりました`, big: true}); refreshTop(); });
  on("badge", b => toast(`${b.emoji} バッジ「${b.ja}」をゲット！`, "gold"));
  on("daily", n => toast(`🎯 今日のミッション全部クリア！ +${n} XP`, "pink"));
  on("level", L => celebrate({emoji: "🔓", title: `¡Nivel ${L.level}!`, sub: `レベル${L.level}「${L.title}」が開きました`, big: true}));
  window.addEventListener("hashchange", route);
  document.addEventListener("hy:xp", () => { const a = $("#chipXP"), b = $("#chipStreak"); if (a) a.textContent = S.xp; if (b) b.textContent = streakNow(); });
  document.addEventListener("pointerdown", unlockAudio, {once: true});
  route();
  if (S.migratedCount) { toast(`試作版の進み具合（${S.migratedCount}枚）を引き継ぎました`); delete S.migratedCount; }
}

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
start();
