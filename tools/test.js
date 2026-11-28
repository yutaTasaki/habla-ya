// アプリのテスト：  node tools/test.js
// 1) 発音判定  2) 書き間違い（読み込む名前・ファイル名・型の id）を機械で見つける
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {judge, normalize, numToEs} from "../js/judge.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
let fail = 0, pass = 0;
const t = (name, cond, info = "") => { if (cond) pass++; else { fail++; console.log("✗ " + name + (info ? "  → " + info : "")); } };

// 1) 判定
t("記号・大文字・アクセントを無視", judge("quiero tres tacos por favor", "¡Quiero tres tacos, por favor!").result === "ok");
t("アクセントなしでも正解", judge("donde esta el bano", "¿Dónde está el baño?").result === "ok");
t("数字で返ってきても正解", judge("quiero 3 tacos", "Quiero tres tacos.").result === "ok");
t("8割一致はおしい", judge("quiero tres taco por favor", "Quiero tres tacos, por favor.").result === "casi");
t("違う文は不正解", judge("hola", "Quiero tres tacos.").result === "ng");
t("accept の言い方も正解", judge("quiero unos tacos", ["Quiero tacos.", "Quiero unos tacos"]).result === "ok");
t("候補の2番目で正解", judge(["kiero tacos", "quiero tacos"], "Quiero tacos.").result === "ok");
t("数の読み 1250", numToEs(1250) === "mil doscientos cincuenta", numToEs(1250));
t("数の読み 21", numToEs(21) === "veintiuno");
t("数の読み 45", numToEs(45) === "cuarenta y cinco");
t("時刻 7:30", normalize("a las 7:30") === "a las siete treinta", normalize("a las 7:30"));

// 2) JS の文法
const jsFiles = [];
(function walk(d) { for (const f of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith(".js")) jsFiles.push(p); } })(path.join(ROOT, "js"));
jsFiles.push(path.join(ROOT, "sw.js"));
for (const f of jsFiles) {
  try { execFileSync(process.execPath, ["--check", f], {stdio: "pipe"}); pass++; }
  catch (e) { fail++; console.log("✗ 文法エラー " + path.relative(ROOT, f) + "\n" + String(e.stderr)); }
}

// 3) import {a, b} from "./x.js" の名前が、x.js に export されているか
for (const f of jsFiles) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*"([^"]+)"/g)) {
    const target = path.resolve(path.dirname(f), m[2]);
    if (!fs.existsSync(target)) { t(`${path.relative(ROOT, f)} の読み込み先`, false, m[2]); continue; }
    const tsrc = fs.readFileSync(target, "utf8");
    for (const name of m[1].split(",").map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)) {
      const ok = new RegExp(`export\\s+(?:async\\s+)?(?:function\\*?|const|let|class)\\s+${name.replace(/\$/g, "\\$")}(?![\\w$])`).test(tsrc);
      t(`${path.relative(ROOT, f)} が読む「${name}」が ${m[2]} にある`, ok);
    }
  }
}

// 4) Service Worker に書いたファイルが全部ある・js ファイルが全部入っている
const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const shell = [...sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map(m => m[1]).filter(x => x !== "./");
for (const s of shell) t(`sw.js の ${s} がある`, fs.existsSync(path.join(ROOT, s)));
for (const f of jsFiles) { const rel = path.relative(ROOT, f).replace(/\\/g, "/"); if (rel !== "sw.js") t(`sw.js に ${rel} が入っている（オフライン用）`, shell.includes(rel)); }

// 5) 「私の話」のヒントが指す型 id がパックにある
const packIds = new Set();
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, "packs/index.json"), "utf8"));
for (const p of idx.packs) for (const pt of JSON.parse(fs.readFileSync(path.join(ROOT, "packs", p), "utf8")).patterns) packIds.add(pt.id);
const hist = fs.readFileSync(path.join(ROOT, "js/modes/historia.js"), "utf8");
for (const m of hist.matchAll(/pattern: "([^"]+)"/g)) t(`私の話のヒントの型 ${m[1]} がパックにある`, packIds.has(m[1]));
// バッジが見る会話 id
const core = fs.readFileSync(path.join(ROOT, "js/core.js"), "utf8");
const missionIds = new Set(); for (const p of idx.packs) for (const m of JSON.parse(fs.readFileSync(path.join(ROOT, "packs", p), "utf8")).missions) missionIds.add(m.id);
for (const m of core.matchAll(/S\.missions\["([^"]+)"\]/g)) t(`バッジが見る会話 ${m[1]} がパックにある`, missionIds.has(m[1]));

console.log(`\nテスト ${pass + fail} 件中 ${pass} 件 OK` + (fail ? `、${fail} 件 だめ` : ""));
process.exit(fail ? 1 : 0);
