// 発音判定：大文字小文字・記号・アクセント記号の違いを無視して比べる。
// 少しの違い（語の8割以上一致）は「おしい（casi）」にする。
// ブラウザ（アプリ）と node（チェック用スクリプト・テスト）の両方で使う。

const ONES = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve",
  "diez", "once", "doce", "trece", "catorce", "quince", "dieciseis", "diecisiete", "dieciocho", "diecinueve",
  "veinte", "veintiuno", "veintidos", "veintitres", "veinticuatro", "veinticinco", "veintiseis", "veintisiete", "veintiocho", "veintinueve"];
const TENS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const HUNDREDS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

// 数字をスペイン語の言葉にする（音声認識が「3 tacos」と返すことがあるため）
export function numToEs(n) {
  n = Number(n);
  if (!Number.isFinite(n) || n < 0 || n > 999999) return String(n);
  if (n < 30) return ONES[n];
  if (n < 100) { const t = Math.floor(n / 10), u = n % 10; return TENS[t] + (u ? " y " + ONES[u] : ""); }
  if (n === 100) return "cien";
  if (n < 1000) { const h = Math.floor(n / 100), r = n % 100; return HUNDREDS[h] + (r ? " " + numToEs(r) : ""); }
  const th = Math.floor(n / 1000), r = n % 1000;
  return (th === 1 ? "mil" : numToEs(th) + " mil") + (r ? " " + numToEs(r) : "");
}

export function normalize(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "") // アクセント記号をとる（ñ も n になる）
    .replace(/(\d+):(\d+)/g, (m, h, mi) => numToEs(h) + " " + numToEs(mi))
    .replace(/\d+/g, d => " " + numToEs(d) + " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokens(s) { const n = normalize(s); return n ? n.split(" ") : []; }

// 語の並びの一致度（最長共通部分列 / 長いほうの語数）
export function similarity(a, b) {
  const x = tokens(a), y = tokens(b);
  if (!x.length && !y.length) return 1;
  if (!x.length || !y.length) return 0;
  const dp = Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    let prev = 0;
    for (let j = 1; j <= y.length; j++) {
      const tmp = dp[j];
      dp[j] = x[i - 1] === y[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[y.length] / Math.max(x.length, y.length);
}

// heard: 認識結果の候補（文字列か配列）、targets: 正解の言い方の一覧
// 戻り値: {result: "ok" | "casi" | "ng", score, best, heard}
export function judge(heard, targets) {
  const hs = (Array.isArray(heard) ? heard : [heard]).filter(Boolean);
  targets = (Array.isArray(targets) ? targets : [targets]).filter(Boolean);
  let best = {result: "ng", score: 0, best: targets[0] || "", heard: hs[0] || ""};
  for (const h of hs) {
    for (const t of targets) {
      const nh = normalize(h), nt = normalize(t);
      const score = nh === nt ? 1 : similarity(h, t);
      if (score > best.score) best = {result: "ng", score, best: t, heard: h};
    }
  }
  best.result = best.score >= 0.999 ? "ok" : best.score >= 0.8 ? "casi" : "ng";
  return best;
}
