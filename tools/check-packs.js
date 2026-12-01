// 中身（パック）のチェック用スクリプト
// 使い方:  node tools/check-packs.js            … packs/index.json に書いた全部を調べる
//          node tools/check-packs.js packs/level3.json  … 1つだけ調べる
// エラーが1つでもあれば終了コード1。警告は目安（直すとよい所）。
import fs from "node:fs";
import path from "node:path";
import {normalize} from "../js/judge.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const errors = [], warns = [];
const err = (f, m) => errors.push(`[エラー] ${f}: ${m}`);
const warn = (f, m) => warns.push(`[警告]   ${f}: ${m}`);

// メキシコでは使わない言い方（スペイン式）
// 語の区切りは \p{L}（アクセント付きの文字も文字として扱う）
const w = src => new RegExp(`(?<!\\p{L})(?:${src})(?!\\p{L})`, "iu");
const SPAIN = [
  [w("vosotr[oa]s"), "vosotros（→ ustedes）"], [w("vuestr[oa]s?"), "vuestro（→ su / de ustedes）"],
  [w("(?!(?:dieci|veinti)séis(?!\\p{L}))\\p{L}+(?:áis|éis)"), "vosotros の活用（-áis/-éis）"], // 16・26 は正しいつづりなので除く [w("sois"), "sois"], [w("os"), "os（→ les / los）"],
  [w("ordenador(?:es)?"), "ordenador（→ computadora）"],
  [w("coches?"), "coche（→ carro）"], [w("zumos?"), "zumo（→ jugo）"], [w("patatas?"), "patata（→ papa）"],
  [w("móvil(?:es)?"), "móvil（→ celular）"], [w("billetes?"), "billete（切符は boleto）"], [w("conducir|conduzco"), "conducir（→ manejar）"],
  [w("coger|cojo|coge"), "coger（→ tomar / agarrar）"], [w("gafas"), "gafas（→ lentes）"], [w("mola|molar"), "mola（→ padre / chido）"],
  [w("frigorífico|nevera"), "nevera（→ refri）"], [w("euros?"), "euro（→ pesos）"],
];
const KATA = /^[゠-ヿ　\s・ー、。？！?!,.0-9０-９〜~]+$/;
const ID = /^(w|p|pt|l|m)\d*-[a-z0-9-]+$/;

function checkText(file, where, es) {
  if (typeof es !== "string" || !es.trim()) { err(file, `${where}: スペイン語が空`); return; }
  for (const [re, name] of SPAIN) if (re.test(es)) err(file, `${where}: メキシコで使わない言い方「${name}」→ "${es}"`);
  if (/\?/.test(es) && !/¿/.test(es)) warn(file, `${where}: 疑問文の頭に ¿ がない → "${es}"`);
  if (/!$/.test(es) && !/¡/.test(es)) warn(file, `${where}: 感嘆文の頭に ¡ がない → "${es}"`);
}
function needStr(file, where, v, name) { if (typeof v !== "string" || !v.trim()) { err(file, `${where}: "${name}" がない／空`); return false; } return true; }
function needYomi(file, where, v) { if (needStr(file, where, v, "yomi") && !KATA.test(v)) err(file, `${where}: yomi はカタカナで → "${v}"`); }

const seenIds = new Map();
const seenWordEs = new Map();
function useId(file, where, id) {
  if (!needStr(file, where, id, "id")) return;
  if (!ID.test(id)) err(file, `${where}: id の形がちがう（例 w2-taco, p1-hola, pt3-donde, l4-07, m-tacos）→ "${id}"`);
  if (seenIds.has(id)) err(file, `${where}: id "${id}" が重複（${seenIds.get(id)} でも使用）`);
  else seenIds.set(id, `${file} ${where}`);
}

// 分解表示 "parts": [["Quiero","ほしい"], ...]：つなげると元の文と同じになること
// 1つのファイルで1文でも parts があれば、2語以上の文は全部に parts が必要（書き漏れ防止）
function checkParts(file, at, it, todo) {
  if (it.gram != null && (typeof it.gram !== "string" || !it.gram.trim())) err(file, `${at}: gram が空`);
  if (it.en != null && (typeof it.en !== "string" || !it.en.trim())) err(file, `${at}: en が空`);
  if (it.en_note != null && !it.en) err(file, `${at}: en_note だけあって en（英語の文）がない`);
  if (it.parts == null) { if (normalize(it.es).split(" ").length > 1) todo.push(at); return; }
  if (!Array.isArray(it.parts) || !it.parts.length || !it.parts.every(x => Array.isArray(x) && (x.length === 2 || x.length === 3) && x.every(y => typeof y === "string" && y.trim()))) {
    err(file, `${at}: parts は [["スペイン語","意味"(,"英語の似た単語")], ...] の形で`); return;
  }
  const joined = normalize(it.parts.map(x => x[0]).join(" "));
  if (joined !== normalize(it.es)) err(file, `${at}: parts をつなげても文にならない → "${joined}" ／ 文 "${normalize(it.es)}"`);
}

function checkPack(file, data, expectLevel) {
  if (typeof data.level !== "number") err(file, `"level" が数字でない`);
  if (expectLevel != null && data.level !== expectLevel) err(file, `level が ${data.level}（index.json の順番では ${expectLevel}）`);
  needStr(file, "全体", data.title, "title");
  for (const k of ["words", "phrases", "patterns", "listening", "missions"]) if (!Array.isArray(data[k])) err(file, `"${k}" が配列でない`);
  const W = data.words || [], P = data.phrases || [], T = data.patterns || [], L = data.listening || [], M = data.missions || [];
  const todo = [], hasParts = [...P, ...T.flatMap(t => t.drills || [])].some(x => x.parts);

  W.forEach((w, i) => {
    const at = `words[${i}] ${w.es || ""}`;
    useId(file, at, w.id); checkText(file, at, w.es); needStr(file, at, w.ja, "ja"); needYomi(file, at, w.yomi);
    if (!Array.isArray(w.tags) || !w.tags.length) err(file, `${at}: tags がない`);
    const key = normalize(w.es);
    if (seenWordEs.has(key) && seenWordEs.get(key) !== file) warn(file, `${at}: 同じ単語が ${seenWordEs.get(key)} にもある`);
    else if (seenWordEs.has(key)) err(file, `${at}: 同じ単語が同じファイルに2回`);
    else seenWordEs.set(key, file);
  });
  P.forEach((p, i) => {
    const at = `phrases[${i}] ${p.es || ""}`;
    useId(file, at, p.id); checkText(file, at, p.es); needStr(file, at, p.ja, "ja"); needYomi(file, at, p.yomi); needStr(file, at, p.cat, "cat"); checkParts(file, at, p, todo);
  });
  T.forEach((t, i) => {
    const at = `patterns[${i}] ${t.es || ""}`;
    useId(file, at, t.id); needStr(file, at, t.ja, "ja"); needStr(file, at, t.note, "note");
    if (!needStr(file, at, t.es, "es")) return;
    if (!t.es.includes("___")) err(file, `${at}: 型の es に入れ替える所 "___" がない`);
    const fixed = t.es.split("___").map(normalize).filter(Boolean);
    if (!Array.isArray(t.drills)) { err(file, `${at}: drills が配列でない`); return; }
    if (t.drills.length < 10) err(file, `${at}: ドリルが ${t.drills.length} 問（10問以上必要）`);
    const seen = new Set();
    t.drills.forEach((d, j) => {
      const dat = `${at} drills[${j}]`;
      needStr(file, dat, d.ja, "ja"); checkText(file, dat, d.es); needYomi(file, dat, d.yomi); checkParts(file, dat, d, todo);
      if (!Array.isArray(d.accept)) err(file, `${dat}: accept が配列でない`);
      else d.accept.forEach((a, k) => checkText(file, `${dat} accept[${k}]`, a));
      const n = normalize(d.es);
      if (seen.has(n)) err(file, `${dat}: 同じ答えのドリルが重複 "${d.es}"`); seen.add(n);
      if (!t.loose) for (const f of fixed) if (!(" " + n + " ").includes(" " + f + " ")) err(file, `${dat}: 型の「${f}」が答えに入っていない → "${d.es}"（わざとなら pattern に "loose": true）`);
      if (n.split(" ").length > 12) warn(file, `${dat}: 長すぎ（初心者の型ドリルは短く）`);
    });
  });
  L.forEach((l, i) => {
    const at = `listening[${i}] ${l.audio_es || ""}`;
    useId(file, at, l.id); checkText(file, at, l.audio_es); needStr(file, at, l.ja, "ja");
    const kind = l.kind || "meaning";
    if (!["meaning", "reply"].includes(kind)) err(file, `${at}: kind は "meaning" か "reply"`);
    if (!Array.isArray(l.choices) || l.choices.length !== 4) { err(file, `${at}: choices は4つ`); return; }
    if (new Set(l.choices).size !== 4) err(file, `${at}: choices に同じものがある`);
    if (kind === "meaning" && !l.choices.includes(l.ja)) err(file, `${at}: 正解の ja "${l.ja}" が choices に入っていない`);
    if (kind === "reply") {
      if (!l.choices.includes(l.answer)) err(file, `${at}: answer が choices に入っていない`);
      l.choices.forEach((c, k) => checkText(file, `${at} choices[${k}]`, c));
      if (!Array.isArray(l.choices_ja) || l.choices_ja.length !== 4) err(file, `${at}: reply の問題は choices_ja（日本語訳）を4つ`);
    }
  });
  if (hasParts) todo.forEach(at => err(file, `${at}: 分解表示 parts がない（このファイルは他の文に parts がある）`));
  else if (todo.length) warn(file, `分解表示 parts がまだ（${todo.length}文）`);
  const replyN = L.filter(l => l.kind === "reply").length;
  M.forEach((m, i) => {
    const at = `missions[${i}] ${m.id || ""}`;
    useId(file, at, m.id); needStr(file, at, m.title, "title"); needStr(file, at, m.npc, "npc"); needStr(file, at, m.char, "char");
    if (m.char && !CHARS.includes(m.char)) err(file, `${at}: char "${m.char}" はアプリに無い（使えるのは ${CHARS.join(", ")}）`);
    if (!Array.isArray(m.steps) || m.steps.length < 3) { err(file, `${at}: steps は3つ以上`); return; }
    const reach = new Set([0]); let canEnd = false;
    m.steps.forEach((s, j) => {
      const sat = `${at} steps[${j}]`;
      checkText(file, sat, s.npc_es); needStr(file, sat, s.npc_ja, "npc_ja");
      if (!Array.isArray(s.replies) || s.replies.length < 2) { err(file, `${sat}: replies は2つ以上（選択肢になる）`); return; }
      const good = s.replies.filter(r => !r.bad);
      if (!good.length) err(file, `${sat}: 正しい返事（bad でない）が1つもない`);
      s.replies.forEach((r, k) => {
        const rat = `${sat} replies[${k}]`;
        checkText(file, rat, r.es); needStr(file, rat, r.ja, "ja"); needYomi(file, rat, r.yomi);
        if (r.accept != null && !Array.isArray(r.accept)) err(file, `${rat}: accept は配列`);
        if (r.bad) { checkText(file, `${rat} react_es`, r.react_es); needStr(file, rat, r.react_ja, "react_ja"); return; }
        if (r.next === null) { if (reach.has(j)) canEnd = true; return; }
        if (!Number.isInteger(r.next) || r.next <= j || r.next >= m.steps.length) err(file, `${rat}: next は ${j + 1}〜${m.steps.length - 1} の数字か null（終わり）→ ${r.next}`);
        else if (reach.has(j)) reach.add(r.next);
      });
    });
    m.steps.forEach((s, j) => { if (!reach.has(j)) err(file, `${at} steps[${j}]: どの返事からもたどり着けない`); });
    if (!canEnd) err(file, `${at}: 会話が終わらない（どこかの返事を next: null に）`);
  });

  const range = (name, n, lo, hi) => { if (n < lo || n > hi) warn(file, `${name} が ${n}（目安 ${lo}〜${hi}）`); };
  range("単語", W.length, 60, 100); range("フレーズ", P.length, 20, 30); range("型", T.length, 3, 5);
  range("聞き取り", L.length, 20, 20); range("会話ミッション", M.length, 2, 3);
  if (L.length && !replyN) warn(file, `聞き取りに「返事を選ぶ」問題（kind: "reply"）がない`);
  return {words: W.length, phrases: P.length, patterns: T.length, drills: T.reduce((a, t) => a + (t.drills || []).length, 0), listening: L.length, missions: M.length};
}

// アプリが持っているキャラクター（js/chars.js と同じ一覧にする）
const charsSrc = fs.readFileSync(path.join(ROOT, "js/chars.js"), "utf8");
const CHARS = [...charsSrc.matchAll(/^\s{2}"?([a-z-]+)"?:\s*\{\s*name:/gm)].map(m => m[1]);

function load(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) { err(rel, "ファイルがない"); return null; }
  try { return JSON.parse(fs.readFileSync(p, "utf8")); }
  catch (e) { err(rel, "JSON の書き方がまちがっている: " + e.message); return null; }
}

const args = process.argv.slice(2);
let targets;
if (args.length) targets = args.map(a => [path.relative(ROOT, path.resolve(a)).replace(/\\/g, "/"), null]);
else {
  const idx = load("packs/index.json");
  if (!idx || !Array.isArray(idx.packs)) { err("packs/index.json", `{"packs": ["level1.json", ...]} の形にする`); targets = []; }
  else targets = idx.packs.map((f, i) => ["packs/" + f, i + 1]);
}
const summary = [];
for (const [rel, lv] of targets) {
  const d = load(rel);
  if (d) summary.push([rel, checkPack(rel, d, lv)]);
}
for (const [rel, s] of summary) console.log(`${rel}: 単語${s.words} フレーズ${s.phrases} 型${s.patterns}（ドリル${s.drills}） 聞き取り${s.listening} 会話${s.missions}`);
if (warns.length) console.log("\n" + warns.join("\n"));
if (errors.length) { console.log("\n" + errors.join("\n") + `\n\nエラー ${errors.length} 件`); process.exit(1); }
console.log(`\nエラー 0 件（警告 ${warns.length} 件）`);
