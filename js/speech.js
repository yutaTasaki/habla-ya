// 音声：読み上げ（SpeechSynthesis）とマイク判定（SpeechRecognition）
// 声の選び方は試作版と同じ：es-MX → es-US → es-419 → その他の es。
// スペイン語の声がない端末では日本語の声で読ませず、入れ方の案内を出す。
import {S} from "./core.js";

let ES_VOICE = null, TOTAL = 0;
const noteListeners = [];
export function onVoiceNote(fn) { noteListeners.push(fn); }

export function pickVoice() {
  TOTAL = 0;
  try {
    const vs = speechSynthesis.getVoices();
    TOTAL = vs.length;
    const norm = v => v.lang.replace("_", "-").toLowerCase();
    const es = vs.filter(v => norm(v).startsWith("es"));
    const order = ["es-mx", "es-us", "es-419"];
    ES_VOICE = order.map(p => es.find(v => norm(v).startsWith(p))).find(Boolean) || es[0] || null;
  } catch (e) { ES_VOICE = null; }
  const missing = TOTAL > 0 && !ES_VOICE;
  noteListeners.forEach(f => f(missing));
  return TOTAL;
}
export function voiceName() { return ES_VOICE ? `${ES_VOICE.name}（${ES_VOICE.lang}）` : TOTAL ? "スペイン語の声がありません" : "（端末におまかせ）"; }
export const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

// 読み上げ。終わったら resolve する（止まってしまう端末用に時間切れでも resolve）
export function speak(text, opts = {}) {
  return new Promise(resolve => {
    if (!ttsSupported || !text) return resolve(false);
    try {
      const total = pickVoice();
      if (!ES_VOICE && total > 0) return resolve(false); // 日本語の声で読ませない
      const u = new SpeechSynthesisUtterance(text);
      if (ES_VOICE) { u.voice = ES_VOICE; u.lang = ES_VOICE.lang; } else u.lang = "es-MX";
      u.rate = opts.rate || S.settings.rate || 0.85;
      let done = false;
      const fin = () => { if (!done) { done = true; clearTimeout(timer); resolve(true); } };
      u.onend = fin; u.onerror = fin;
      const timer = setTimeout(fin, 1500 + text.length * 140 / u.rate);
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { resolve(false); }
  });
}
export function stopSpeak() { try { speechSynthesis.cancel(); } catch (e) {} }

try { speechSynthesis.onvoiceschanged = pickVoice; } catch (e) {}

// ---------- マイク判定 ----------
const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const srSupported = !!SR;
let blocked = false; // マイクを拒否されたら、この起動中は自分で判定にする
export function micOn() { return srSupported && S.settings.mic && !blocked; }

let current = null;
// 話した内容の候補を返す: {alts: [...]} / {error: "..."}
export function listen(maxMs = 7000) {
  return new Promise(resolve => {
    if (!micOn()) return resolve({error: "off"});
    stopSpeak();
    let rec;
    try { rec = new SR(); } catch (e) { return resolve({error: "init"}); }
    current = rec;
    rec.lang = "es-MX";
    rec.interimResults = false;
    rec.maxAlternatives = 5;
    rec.continuous = false;
    let out = null;
    const timer = setTimeout(() => { try { rec.stop(); } catch (e) {} }, maxMs);
    rec.onresult = e => {
      const r = e.results[0];
      out = {alts: Array.from(r).map(a => a.transcript)};
    };
    rec.onerror = e => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") blocked = true;
      out = out || {error: e.error || "error"};
    };
    rec.onend = () => { clearTimeout(timer); current = null; resolve(out || {error: "no-speech"}); };
    try { rec.start(); } catch (e) { clearTimeout(timer); resolve({error: "start"}); }
  });
}
export function stopListen() { try { current && current.stop(); } catch (e) {} }
export function micErrorText(err) {
  return {
    "no-speech": "声が聞こえませんでした。もう少し大きな声で！",
    "not-allowed": "マイクが許可されていません。自分で判定する形にします",
    "service-not-allowed": "この端末ではマイク判定が使えません。自分で判定する形にします",
    "network": "マイク判定にはネットが必要です（機内モード中は自分で判定）",
    "audio-capture": "マイクが見つかりません",
    "aborted": "止めました",
  }[err] || "うまく聞き取れませんでした";
}
