// 効果音：Web Audio API で合成する（音声ファイルなし）
import {S} from "./core.js";

let ctx = null, master = null;
function ac() {
  if (!S.settings.sound) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch (e) { return null; }
}
// 最初のタップで音を出せる状態にする（iPhone の決まり）
export function unlockAudio() { const c = ac(); if (c) { const o = c.createOscillator(), g = c.createGain(); g.gain.value = 0; o.connect(g).connect(master); o.start(); o.stop(c.currentTime + 0.01); } }

const N = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI番号 → 周波数

function tone(freq, start, dur, {type = "sine", vol = 0.3, attack = 0.01, release = 0.12, vibrato = 0, filter = 0, detune = 0} = {}) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.setValueAtTime(vol, t0 + Math.max(attack, dur - release));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node = o;
  if (filter) { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filter; f.Q.value = 1.2; o.connect(f); node = f; }
  if (vibrato) {
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = 5.8; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(vibrato, t0 + Math.min(0.25, dur));
    l.connect(lg).connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05);
  }
  node.connect(g).connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
// トランペットっぽい音（のこぎり波2本をずらして重ね、こもらせる）
function trumpet(n, start, dur, vol = 0.12) {
  const f = N(n);
  tone(f, start, dur, {type: "sawtooth", vol, attack: 0.03, release: 0.08, vibrato: dur > 0.3 ? f * 0.012 : 0, filter: 2600, detune: -6});
  tone(f, start, dur, {type: "sawtooth", vol: vol * 0.8, attack: 0.04, release: 0.08, vibrato: dur > 0.3 ? f * 0.012 : 0, filter: 2200, detune: 7});
}
// ギターを指ではじいたような音
function pluck(n, start, vol = 0.18) { tone(N(n), start, 0.35, {type: "triangle", vol, attack: 0.005, release: 0.3}); }

export const sfx = {
  tap() { tone(N(84), 0, 0.05, {type: "triangle", vol: 0.08}); },
  ok() { tone(N(79), 0, 0.12, {type: "triangle", vol: 0.25}); tone(N(84), 0.09, 0.22, {type: "triangle", vol: 0.25}); tone(N(91), 0.09, 0.22, {type: "sine", vol: 0.08}); },
  combo(n) { const base = 72 + Math.min(n, 10); [0, 4, 7, 12].forEach((s, i) => tone(N(base + s), i * 0.05, 0.12, {type: "square", vol: 0.06, filter: 3000})); },
  casi() { tone(N(76), 0, 0.12, {type: "triangle", vol: 0.2}); tone(N(79), 0.1, 0.18, {type: "triangle", vol: 0.18}); },
  ng() { tone(N(64), 0, 0.14, {type: "sine", vol: 0.2}); tone(N(60), 0.12, 0.24, {type: "sine", vol: 0.18}); }, // 怒らない、やわらかい音
  tick() { tone(N(96), 0, 0.03, {type: "square", vol: 0.04}); },
  timeup() { tone(N(67), 0, 0.12, {type: "triangle", vol: 0.18}); tone(N(62), 0.1, 0.12, {type: "triangle", vol: 0.16}); tone(N(55), 0.2, 0.3, {type: "triangle", vol: 0.14}); },
  star(i = 0) { tone(N(84 + i * 4), 0, 0.3, {type: "sine", vol: 0.2}); tone(N(96 + i * 4), 0.02, 0.25, {type: "triangle", vol: 0.06}); },
  pop() { tone(N(72), 0, 0.06, {type: "sine", vol: 0.15}); tone(N(79), 0.03, 0.06, {type: "sine", vol: 0.1}); },
  // マリアッチ風の短いファンファーレ（タ・タ・タ・ターン → 和音）＋ギターの刻み
  fanfare() {
    const q = 0.13;
    [[67, 0, q], [72, q, q], [76, 2 * q, q], [79, 3 * q, q * 2.2], [76, 5.4 * q, q * 0.8], [79, 6.3 * q, q * 0.8], [84, 7.2 * q, q * 5]].forEach(([n, s, d]) => trumpet(n, s, d));
    [[64, 7.2 * q, q * 5], [67, 7.2 * q, q * 5]].forEach(([n, s, d]) => trumpet(n, s, d, 0.07));
    [0, 1.5, 3, 4.5, 6, 7.2].forEach((s, i) => pluck(i % 2 ? 55 : 48, s * q, 0.16));
    [7.2, 7.3, 7.4].forEach((s, i) => pluck([60, 64, 67][i], s * q, 0.1));
  },
  // ランクアップ用の長めの版
  grande() { this.fanfare(); setTimeout(() => { [[72, 0, .16], [76, .16, .16], [79, .32, .16], [84, .48, .9]].forEach(([n, s, d]) => trumpet(n, s, d, 0.1)); }, 1400); },
};
