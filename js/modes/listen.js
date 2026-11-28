// モード3「¿Qué Dijo?（何て言った？）」聞き取り。文字は隠して音声だけ
import {S, C, h, go, save, shuffle, addXP, levelUnlocked} from "../core.js";
import {speak} from "../speech.js";
import {sfx} from "../sfx.js";
import {confetti, floatXP} from "../fx.js";

const ROUND = 10, SLOW_MAX = 2;

export function render(view) {
  const pool = C.listening.filter(l => levelUnlocked(l.level));
  if (!pool.length) { view.append(h("p", {class: "note"}, "聞き取りの問題がありません。")); return; }
  // 前に間違えた問題を優先して出す
  const miss = S.listenMiss || (S.listenMiss = {});
  const sorted = shuffle(pool).sort((a, b) => (miss[b.id] || 0) - (miss[a.id] || 0));
  const qs = shuffle(sorted.slice(0, Math.min(ROUND, pool.length)));
  let qi = 0, ok = 0, gained = 0, slowUsed = 0, answered = false, gone = false;

  const hud = h("div", {class: "hud"});
  const body = h("div", {style: {display: "flex", flexDirection: "column", flex: 1}});
  view.append(hud, body);

  function play(slow, btn) {
    const q = qs[qi];
    const sp = btn || body.querySelector(".big-speaker");
    sp && sp.classList.add("playing");
    speak(q.audio_es, slow ? {rate: 0.55} : {}).then(() => sp && sp.classList.remove("playing"));
  }

  function ask() {
    answered = false; slowUsed = 0;
    const q = qs[qi];
    const reply = q.kind === "reply";
    hud.innerHTML = "";
    hud.append(h("span", null, `${qi + 1} / ${qs.length}`), h("span", {class: "muted"}, `正解 ${ok}`));
    body.innerHTML = "";
    body.append(h("div", {class: "center muted", style: {fontWeight: 800}}, reply ? "何と返事する？ 正しい返事を選ぼう" : "何て言った？ 意味を選ぼう"));
    const speaker = h("button", {class: "big-speaker", type: "button", "aria-label": "もう一度聞く", onclick: e => play(false, e.currentTarget)}, "🔊");
    body.append(speaker);
    const slowBtn = h("button", {class: "btn small ghost", type: "button", onclick: () => {
      if (slowUsed >= SLOW_MAX) return;
      slowUsed++; play(true);
      slowBtn.textContent = `🐢 ゆっくり（あと${SLOW_MAX - slowUsed}回）`;
      if (slowUsed >= SLOW_MAX) slowBtn.disabled = true;
    }}, `🐢 ゆっくり（あと${SLOW_MAX}回・XP少し減る）`);
    body.append(h("div", {class: "row", style: {justifyContent: "center"}},
      h("button", {class: "btn small ghost", type: "button", onclick: () => play(false)}, "🔁 もう一度聞く"), slowBtn));
    const opts = reply ? q.choices.map((c, i) => ({key: c, es: c, ja: (q.choices_ja || [])[i]})) : q.choices.map(c => ({key: c, ja: c}));
    const right = reply ? q.answer : q.ja;
    const list = h("div", {class: "choices actions"});
    shuffle(opts).forEach(o => list.append(h("button", {class: "btn choice", type: "button", onclick: e => choose(o.key, right, e.currentTarget, list)},
      o.es ? h("span", {class: "es"}, o.es) : null, o.es ? null : o.ja)));
    body.append(list);
    setTimeout(() => { if (!gone) play(false, speaker); }, 250);
  }

  function choose(key, right, btn, list) {
    if (answered) return;
    answered = true;
    const q = qs[qi];
    const good = key === right;
    [...list.children].forEach(b => {
      b.disabled = true;
      const k = b.querySelector(".es") ? b.querySelector(".es").textContent : b.textContent;
      if (k === right) b.classList.add("right"); else if (b === btn) b.classList.add("wrong");
    });
    if (good) {
      ok++;
      const xp = addXP(10 - slowUsed * 2, {listen: 1});
      gained += xp; floatXP(xp, btn); sfx.ok(); confetti(14, {x: innerWidth / 2, y: btn.getBoundingClientRect().top});
      if (miss[q.id]) miss[q.id] = Math.max(0, miss[q.id] - 1);
    } else {
      addXP(0, {listen: 1}); sfx.ng();
      miss[q.id] = (miss[q.id] || 0) + 1;
    }
    save();
    // 答え合わせ：文字を出す
    const reply = q.kind === "reply";
    const info = h("div", {class: "reveal-text answer"},
      h("div", {class: "verdict " + (good ? "ok" : "ng")}, good ? "¡Correcto!" : "¡Casi! 次はいける！"),
      h("div", {class: "es"}, q.audio_es), h("div", {class: "muted"}, q.ja),
      reply ? h("div", {class: "muted"}, "正しい返事: " + q.answer + "（" + (q.choices_ja || [])[q.choices.indexOf(q.answer)] + "）") : null);
    body.insertBefore(info, list);
    list.append(h("button", {class: "btn main", type: "button", onclick: next}, qi + 1 < qs.length ? "次へ ▶" : "結果を見る"));
    if (reply) setTimeout(() => !gone && speak(q.answer), 300);
  }

  function next() {
    qi++;
    if (qi >= qs.length) return done();
    ask();
  }

  function done() {
    hud.innerHTML = "";
    body.innerHTML = "";
    const perfect = ok === qs.length && qs.length >= ROUND;
    if (perfect) { S.stats.listenPerfect++; gained += addXP(30); }
    save(); addXP(0);
    body.append(h("div", {class: "done-box"},
      h("div", {class: "e"}, perfect ? "👂✨" : ok >= 7 ? "🎉" : "🌱"),
      h("h2", null, perfect ? "¡Oído perfecto!" : ok >= 7 ? "¡Muy bien!" : "¡Sigue así!"),
      h("p", {style: {fontSize: "22px", fontWeight: 800}}, `${ok} / ${qs.length} 問 正解`),
      h("p", {class: "muted"}, `+${gained} XP${perfect ? "（満点ボーナス +30）" : ""}　間違えた問題は次に優先して出ます`)));
    if (perfect) { confetti(60); sfx.fanfare(); }
    body.append(h("div", {class: "actions"},
      h("button", {class: "btn main", type: "button", onclick: () => window.dispatchEvent(new HashChangeEvent("hashchange"))}, "もう一回（10問）"),
      h("button", {class: "btn ghost", type: "button", onclick: () => go("")}, "広場にもどる")));
  }

  ask();
  return () => { gone = true; };
}
