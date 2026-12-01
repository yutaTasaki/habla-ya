// 土台：保存・中身（パック）・復習の間隔・経験値・ランク・連続日数・バッジ・今日のミッション
import {normalize} from "./judge.js";

export const KEY = "habla-ya-v1";
export const DAY = 86400000;
export const INTERVAL = [0, 1, 2, 4, 8, 16]; // 間違えたら0（すぐ再出題）、覚えたら 1→2→4→8→16日後

// ---------- 小さな道具 ----------
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
export const $ = (s, r = document) => r.querySelector(s);
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
export function localDate(t = Date.now()) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
export function slug(s) { return normalize(s).replace(/ /g, "-").slice(0, 40) || "x"; }

// ---------- 保存 ----------
export function defaultState() {
  return {
    v: 1,
    settings: {newPerDay: 10, timer: 5, mic: true, rate: 0.85, sound: true, english: true, unlockAll: false},
    xp: 0,
    streak: {count: 0, last: ""},
    days: {},
    srs: {},
    newToday: {date: "", count: 0},
    patterns: {},
    missions: {},
    badges: {},
    stats: {drillOk: 0, micOk: 0, orderOk: 0, maxCombo: 0, listenPerfect: 0, missionsCleared: 0, cardsSeen: 0},
    story: null, // null = まだ例文を入れていない
    lot: {dir: "ja2es", scope: "all"},
    drillMode: "speak",
  };
}
export let S = defaultState();

function merge(base, add) {
  for (const k of Object.keys(add || {})) {
    if (add[k] && typeof add[k] === "object" && !Array.isArray(add[k]) && base[k] && typeof base[k] === "object" && !Array.isArray(base[k])) merge(base[k], add[k]);
    else base[k] = add[k];
  }
  return base;
}
export function loadState() {
  try { const raw = localStorage.getItem(KEY); if (raw) S = merge(defaultState(), JSON.parse(raw)); } catch (e) { /* 保存が使えない端末：その場だけで遊べる */ }
  return S;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
export function replaceState(obj) {
  if (!obj || typeof obj !== "object" || obj.v !== 1 || typeof obj.xp !== "number") throw new Error("このアプリの書き出しファイルではないようです");
  S = merge(defaultState(), obj);
  save();
}
export function resetState() { S = defaultState(); save(); }
export function exportText() { return JSON.stringify({...S, exportedAt: new Date().toISOString(), app: "habla-ya"}, null, 1); }

// ---------- 中身（パック） ----------
export const C = {levels: [], items: new Map(), patterns: new Map(), missions: [], listening: []};

export async function loadPacks() {
  const res = await fetch("packs/index.json", {cache: "no-cache"});
  if (!res.ok) throw new Error("packs/index.json が読めません");
  const idx = await res.json();
  const files = idx.packs || [];
  const packs = await Promise.all(files.map(f => fetch("packs/" + f, {cache: "no-cache"}).then(r => r.ok ? r.json() : null).catch(() => null)));
  C.levels = packs.filter(Boolean).sort((a, b) => a.level - b.level);
  C.items.clear(); C.patterns.clear(); C.missions = []; C.listening = [];
  let no = 0;
  for (const L of C.levels) {
    for (const p of L.phrases || []) C.items.set(p.id, {...p, type: "phrase", level: L.level, no: ++no});
    for (const w of L.words || []) C.items.set(w.id, {...w, type: "word", level: L.level, cat: (w.tags || [])[0] || "単語", no: ++no});
    for (const t of L.patterns || []) {
      const pt = {...t, level: L.level, drills: (t.drills || []).map(d => ({...d, id: "d:" + t.id + ":" + slug(d.es), pattern: t.id}))};
      C.patterns.set(t.id, pt);
      for (const d of pt.drills) C.items.set(d.id, {...d, type: "drill", level: L.level, emoji: t.emoji, cat: t.es});
    }
    (L.missions || []).forEach((m, i) => C.missions.push({...m, level: L.level, idx: i}));
    for (const l of L.listening || []) C.listening.push({...l, level: L.level});
  }
  if (S.story === null) { S.story = STORY_DEFAULTS.map(s => ({...s})); save(); }
  syncStory();
  migratePrototype();
}

// 自分の話（Mi Historia）の例文。登録した文は復習に混ざる。
export const STORY_DEFAULTS = [
  {id: "my-nombre", topic: "名前", ja: "私の名前はユタです", es: "Me llamo Yuta.", yomi: "メ ジャモ ユタ", emoji: "🙋"},
  {id: "my-origen", topic: "出身", ja: "日本から来ました。日本人です", es: "Soy de Japón. Soy japonés.", yomi: "ソイ デ ハポン ソイ ハポネス", emoji: "🗾"},
  {id: "my-trabajo", topic: "仕事", ja: "YouTubeで動画を作っています", es: "Hago videos para YouTube.", yomi: "アゴ ビデオス パラ ジュトゥブ", emoji: "🎬"},
  {id: "my-hobby", topic: "趣味", ja: "趣味は旅行と写真です", es: "Me gusta viajar y tomar fotos.", yomi: "メ グスタ ビアハール イ トマール フォトス", emoji: "📸"},
  {id: "my-comida", topic: "好きな食べ物", ja: "好きな食べ物はタコス・アル・パストールです", es: "Mi comida favorita son los tacos al pastor.", yomi: "ミ コミダ ファボリタ ソン ロス タコス アル パストール", emoji: "🌮"},
  {id: "my-porque", topic: "なぜスペイン語？", ja: "メキシコを旅したいのでスペイン語を勉強しています", es: "Estudio español porque quiero viajar por México.", yomi: "エストゥディオ エスパニョール ポルケ キエロ ビアハール ポル メヒコ", emoji: "🌎"},
];
export function syncStory() {
  for (const k of [...C.items.keys()]) if (C.items.get(k).type === "story") C.items.delete(k);
  (S.story || []).forEach((s, i) => C.items.set(s.id, {...s, type: "story", level: 1, cat: "私の話", no: 900 + i, accept: s.accept || []}));
}

// 試作版（スペイン語 はじめの一歩）の進み具合を引き継ぐ
const PROTO_KEY = "es-beginner-v1";
const PROTO = {"あいさつ": 14, "自己紹介": 9, "レストラン": 9, "買い物": 5, "移動": 7, "困ったとき": 6, "数・時間": 6};
const PROTO_ES = ["Hola.", "Buenos días.", "Buenas tardes.", "Buenas noches.", "Adiós.", "Hasta luego.", "Por favor.", "Gracias.", "De nada.", "Perdón.", "¿Cómo estás?", "Bien, gracias. ¿Y tú?", "Sí.", "No.",
  "Me llamo Yuta.", "Soy de Japón.", "Mucho gusto.", "Hablo un poco de español.", "No entiendo.", "¿Puede repetir, por favor?", "Más despacio, por favor.", "¿Cómo se dice esto en español?", "¿Habla inglés?",
  "Una mesa para dos, por favor.", "El menú, por favor.", "Quiero agua, por favor.", "Quisiera un café.", "Esto, por favor.", "Sin carne, por favor.", "¡Está muy rico!", "La cuenta, por favor.", "¿Puedo pagar con tarjeta?",
  "¿Cuánto cuesta?", "Es muy caro.", "Solo estoy mirando.", "Me lo llevo.", "¿Tiene otra talla?",
  "¿Dónde está la estación?", "¿Dónde está el baño?", "A la derecha.", "A la izquierda.", "Todo derecho.", "¿Está lejos?", "¿A qué hora sale el tren?",
  "¡Ayuda!", "¿Puede ayudarme?", "Necesito un médico.", "No me siento bien.", "Perdí mi pasaporte.", "Llame a la policía.",
  "uno, dos, tres", "cuatro, cinco, seis", "siete, ocho, nueve, diez", "¿Qué hora es?", "Hoy", "Mañana"];
function migratePrototype() {
  if (S.migrated) return;
  S.migrated = true;
  try {
    const raw = localStorage.getItem(PROTO_KEY);
    if (!raw) { save(); return; }
    const old = JSON.parse(raw).cards || {};
    const byEs = new Map([...C.items.values()].filter(i => i.type === "phrase").map(i => [normalize(i.es), i.id]));
    let k = 0, moved = 0;
    for (const [cat, n] of Object.entries(PROTO)) for (let i = 0; i < n; i++, k++) {
      const st = old[cat + i], id = byEs.get(normalize(PROTO_ES[k]));
      if (st && id && !S.srs[id]) { S.srs[id] = {box: st.box || 0, due: st.due || 0}; moved++; }
    }
    S.migratedCount = moved;
  } catch (e) {}
  save();
}

// ---------- レベルのカギ ----------
export function levelCleared(L) {
  const pts = (L.patterns || []).every(t => (S.patterns[t.id] || {}).best >= 7);
  const ms = (L.missions || []).every(m => (S.missions[m.id] || {}).stars >= 1);
  return pts && ms;
}
export function levelUnlocked(n) {
  if (S.settings.unlockAll || n <= 1) return true;
  const i = C.levels.findIndex(L => L.level === n);
  if (i <= 0) return i === 0;
  return levelUnlocked(C.levels[i - 1].level) && levelCleared(C.levels[i - 1]);
}
export function unlockedLevels() { return C.levels.filter(L => levelUnlocked(L.level)); }
export function levelStars(n) { return C.missions.filter(m => m.level === n).reduce((a, m) => a + ((S.missions[m.id] || {}).stars || 0), 0); }
// レベルの中の会話：1つ目は最初から。次は「前をクリア」かつ「そのレベルの★が 2×番号−1 以上」
export function missionNeed(m) { return m.idx === 0 ? 0 : m.idx * 2 - 1; }
export function missionUnlocked(m) {
  if (!levelUnlocked(m.level)) return false;
  if (S.settings.unlockAll || m.idx === 0) return true;
  const prev = C.missions.find(x => x.level === m.level && x.idx === m.idx - 1);
  return (S.missions[prev.id] || {}).stars >= 1 && levelStars(m.level) >= missionNeed(m);
}

// ---------- 復習（間隔をあける） ----------
export function srsOf(id) { return S.srs[id]; }
export function dueItems(filter = () => true) {
  const now = Date.now();
  return [...C.items.values()].filter(i => S.srs[i.id] && S.srs[i.id].due <= now && levelUnlocked(i.level) && filter(i));
}
export function newLeft() { return S.newToday.date === localDate() ? Math.max(0, S.settings.newPerDay - S.newToday.count) : S.settings.newPerDay; }
export function grade(id, good) {
  let s = S.srs[id];
  if (!s) {
    s = {box: 0, due: 0};
    if (S.newToday.date !== localDate()) S.newToday = {date: localDate(), count: 0};
    S.newToday.count++;
  }
  if (good) { s.box = Math.min(s.box + 1, 5); s.due = Date.now() + INTERVAL[s.box] * DAY - 3600000; } // 1時間早めにして「翌朝」に出るように
  else { s.box = 0; s.due = Date.now(); }
  S.srs[id] = s;
  save();
}
export function knownCount() { return Object.values(S.srs).filter(s => s.box >= 3).length; }

// ---------- 経験値・ランク ----------
export const RANKS = [
  {xp: 0, es: "Turista", ja: "旅行者", emoji: "🧳"},
  {xp: 300, es: "Viajero", ja: "旅人", emoji: "🎒"},
  {xp: 1000, es: "Vecino", ja: "ご近所さん", emoji: "🏘️"},
  {xp: 2500, es: "Amigo", ja: "友だち", emoji: "🤝"},
  {xp: 5000, es: "Compadre", ja: "相棒", emoji: "🎺"},
  {xp: 10000, es: "Chilango", ja: "メキシコシティっ子", emoji: "🏙️"},
];
export function rankOf(xp = S.xp) { let r = 0; RANKS.forEach((x, i) => { if (xp >= x.xp) r = i; }); return r; }

const listeners = {rankup: [], badge: [], daily: [], level: []};
export function on(ev, fn) { listeners[ev].push(fn); }
function emit(ev, data) { for (const f of listeners[ev]) try { f(data); } catch (e) { console.error(e); } }

export function today() {
  const d = localDate();
  if (!S.days[d]) {
    S.days[d] = {drill: 0, listen: 0, mission: 0, cards: 0, combo: 0, xp: 0, bonus: false};
    const keys = Object.keys(S.days).sort();
    while (keys.length > 30) delete S.days[keys.shift()];
  }
  return S.days[d];
}

export function touchStreak() {
  const d = localDate(), y = localDate(Date.now() - DAY);
  if (S.streak.last === d) return;
  S.streak.count = S.streak.last === y ? S.streak.count + 1 : 1;
  S.streak.last = d;
}
export function streakNow() { const d = localDate(), y = localDate(Date.now() - DAY); return S.streak.last === d || S.streak.last === y ? S.streak.count : 0; }

export function addXP(n, counter) {
  const before = rankOf();
  const t = today();
  if (counter) for (const [k, v] of Object.entries(counter)) t[k] = k === "combo" ? Math.max(t[k] || 0, v) : (t[k] || 0) + v;
  n = Math.max(0, Math.round(n));
  S.xp += n; t.xp += n;
  touchStreak();
  const h0 = new Date().getHours();
  if (h0 < 4) S.stats.owl = true;
  checkDaily();
  save();
  try { document.dispatchEvent(new Event("hy:xp")); } catch (e) {}
  const after = rankOf();
  if (after > before) emit("rankup", RANKS[after]);
  checkBadges();
  return n;
}

// ---------- 今日のミッション ----------
const DAILY_POOL = [
  {key: "listen", n: 10, ja: "聞き取りを10問"},
  {key: "mission", n: 1, ja: "会話を1つクリア"},
  {key: "cards", n: 10, ja: "カードを10枚めくる"},
  {key: "combo", n: 5, ja: "コンボ×5を出す"},
  {key: "mission", n: 2, ja: "会話を2つクリア"},
  {key: "listen", n: 20, ja: "聞き取りを20問"},
];
export function dailyMissions(date = localDate()) {
  let seed = [...date].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const pool = DAILY_POOL.slice(), out = [{key: "drill", n: 10, ja: "型ドリルを10問"}];
  while (out.length < 3) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const m = pool.splice(seed % pool.length, 1)[0];
    if (!out.some(o => o.key === m.key)) out.push(m);
  }
  const t = S.days[date] || {};
  return out.map(m => ({...m, have: Math.min(m.n, t[m.key] || 0), done: (t[m.key] || 0) >= m.n}));
}
function checkDaily() {
  const t = today();
  if (!t.bonus && dailyMissions().every(m => m.done)) {
    t.bonus = true; S.xp += 50; t.xp += 50;
    emit("daily", 50);
  }
}

// ---------- バッジ ----------
export const BADGES = [
  {id: "primer-paso", emoji: "👣", ja: "はじめの一歩", how: "初めて練習した", test: () => S.xp > 0},
  {id: "primer-pedido", emoji: "🌮", ja: "初めての注文", how: "タコスの屋台で注文できた", test: () => (S.missions["m-tacos"] || {}).stars >= 1},
  {id: "combo-5", emoji: "🔥", ja: "コンボ×5", how: "型ドリルで5回続けて正解", test: () => S.stats.maxCombo >= 5},
  {id: "combo-10", emoji: "💥", ja: "10コンボ", how: "型ドリルで10回続けて正解", test: () => S.stats.maxCombo >= 10},
  {id: "combo-20", emoji: "🌋", ja: "20コンボ", how: "型ドリルで20回続けて正解", test: () => S.stats.maxCombo >= 20},
  {id: "oido", emoji: "👂", ja: "聞き取り満点", how: "聞き取り10問を全問正解", test: () => S.stats.listenPerfect >= 1},
  {id: "oido-5", emoji: "🎧", ja: "地獄耳", how: "聞き取り満点を5回", test: () => S.stats.listenPerfect >= 5},
  {id: "racha-7", emoji: "📅", ja: "1週間つづけた", how: "7日連続で練習", test: () => S.streak.count >= 7},
  {id: "racha-30", emoji: "🗓️", ja: "1か月つづけた", how: "30日連続で練習", test: () => S.streak.count >= 30},
  {id: "racha-100", emoji: "🏆", ja: "100日つづけた", how: "100日連続で練習", test: () => S.streak.count >= 100},
  {id: "estrellas", emoji: "⭐", ja: "パーフェクト", how: "会話で★3をとった", test: () => Object.values(S.missions).some(m => m.stars >= 3)},
  {id: "mision-5", emoji: "🗺️", ja: "冒険家", how: "会話を5つクリア", test: () => Object.values(S.missions).filter(m => m.stars >= 1).length >= 5},
  {id: "drill-100", emoji: "💪", ja: "型マスター", how: "型ドリルで100問正解", test: () => S.stats.drillOk >= 100},
  {id: "voz-10", emoji: "🎤", ja: "声で勝負", how: "マイクで10回正解", test: () => S.stats.micOk >= 10},
  {id: "orden-10", emoji: "🧩", ja: "並べ替え名人", how: "並べ替えで10問正解", test: () => S.stats.orderOk >= 10},
  {id: "cartas-50", emoji: "🃏", ja: "ロテリア名人", how: "カードを50枚覚えた", test: () => knownCount() >= 50},
  {id: "historia", emoji: "📖", ja: "自分の言葉", how: "自分の文を自分で1つ足した", test: () => (S.story || []).some(s => s.custom)},
  {id: "nivel-3", emoji: "🔓", ja: "レベル3へ", how: "レベル3を開けた", test: () => C.levels.length >= 3 && !S.settings.unlockAll && levelUnlocked(3)},
  {id: "nivel-5", emoji: "🗝️", ja: "レベル5へ", how: "レベル5を開けた", test: () => C.levels.length >= 5 && !S.settings.unlockAll && levelUnlocked(5)},
  {id: "buho", emoji: "🦉", ja: "夜ふかし", how: "夜中（0〜4時）に練習した", test: () => !!S.stats.owl},
  {id: "chilango", emoji: "🏙️", ja: "Chilango", how: "最高ランクになった", test: () => rankOf() === RANKS.length - 1},
];
export function checkBadges() {
  if (!S.settings.unlockAll && C.levels.length) {
    const n = unlockedLevels().length;
    if (n > (S.levelsOpen || 1)) { S.levelsOpen = n; save(); emit("level", C.levels[n - 1]); }
  }
  for (const b of BADGES) {
    if (S.badges[b.id]) continue;
    let ok = false; try { ok = b.test(); } catch (e) {}
    if (ok) { S.badges[b.id] = localDate(); save(); emit("badge", b); }
  }
}

export function go(path) { location.hash = "#/" + path; }
