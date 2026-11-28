// モード4「Misión（ミッション）」場面ごとの会話。返事で会話が分かれる。クリアで★1〜3
import {S, C, h, go, save, shuffle, addXP, levelUnlocked, missionUnlocked, missionNeed, levelStars} from "../core.js";
import {judge} from "../judge.js";
import {speak, listen, micOn, micErrorText, stopListen, stopSpeak} from "../speech.js";
import {charSVG, CHARS} from "../chars.js";
import {sfx} from "../sfx.js";
import {confetti, toast, celebrate} from "../fx.js";

const starsTxt = n => h("span", {class: "stars", "aria-label": `星${n}つ`}, "★".repeat(n), h("span", {class: "off"}, "★".repeat(3 - n)));

export function render(view, param) {
  if (!param) return list(view);
  const m = C.missions.find(x => x.id === param);
  if (!m || !missionUnlocked(m)) { view.append(h("p", {class: "note"}, "このミッションはまだ開いていません。")); return; }
  return play(view, m);
}

function list(view) {
  view.append(h("p", {class: "muted"}, "相手が話しかけてくる → 制限時間内に返事をしよう。★は「速さ・正確さ・ヒントを使わなかった」の3つ。★を集めると次の場面が開きます。"));
  const box = h("div", {class: "mis-list"});
  for (const L of C.levels) {
    const open = levelUnlocked(L.level);
    box.append(h("div", {class: "sec-title"}, `Nivel ${L.level}`, h("small", {class: "muted"}, `  ${L.title}  ★${levelStars(L.level)}${open ? "" : "  🔒"}`)));
    for (const m of C.missions.filter(x => x.level === L.level)) {
      const st = (S.missions[m.id] || {}).stars || 0, ok = missionUnlocked(m);
      const need = Math.max(0, missionNeed(m) - levelStars(L.level));
      box.append(h("button", {class: "btn mis-item", type: "button", disabled: !ok, onclick: () => { sfx.tap(); go("mision/" + m.id); }},
        h("span", {class: "npc", html: charSVG(m.char)}),
        h("span", {style: {flex: 1}}, h("span", {class: "t"}, m.title), h("br"), h("span", {class: "muted"}, `${(CHARS[m.char] || {}).name || ""}（${m.npc}）`), h("br"),
          ok ? starsTxt(st) : h("span", {class: "muted"}, open ? (need ? `🔒 このレベルの★をあと${need}こ` : "🔒 前の会話をクリアすると開く") : "🔒 レベルが開くと遊べる"))));
    }
  }
  view.append(box);
}

function play(view, m) {
  const ch = CHARS[m.char] || {name: m.npc, ja: m.npc};
  const base = (Number(S.settings.timer) || 5) * 3; // 返事の制限時間（初期 15秒）
  let si = 0, mistakes = 0, hints = 0, slow = 0, phase = "intro", timerId = 0, deadline = 0, ngCount = 0, showChoices = !micOn(), gone = false, subtitles = false;

  const npcBox = h("div", {class: "npc-row"});
  const log = h("div", {class: "log", "aria-live": "polite"});
  const timer = h("div", {class: "timer", "aria-hidden": "true"}, h("i"));
  const body = h("div", {style: {display: "flex", flexDirection: "column", flex: 1}});
  view.append(h("div", {class: "stage"}, log, npcBox, timer), body);

  function drawNpc(text, ja, talking, opts = {}) {
    npcBox.innerHTML = "";
    const hidden = !subtitles && !opts.show;
    npcBox.append(h("div", {html: charSVG(m.char, {talking})}),
      h("div", {class: "bubble"},
        h("div", {class: "name"}, ch.name + "（" + ch.ja + "）"),
        h("div", {class: "es" + (hidden ? " hidden-text" : "")}, text),
        !hidden && ja ? h("div", {class: "ja"}, ja) : null));
  }
  async function npcSay(text, ja, opts) {
    drawNpc(text, ja, true, opts);
    await speak(text);
    if (!gone) drawNpc(text, ja, false, opts);
  }
  function stopTimer() { cancelAnimationFrame(timerId); timerId = 0; }
  function startTimer() {
    deadline = performance.now() + base * 1000;
    const bar = timer.firstChild; let warned = false;
    const loop = now => {
      const r = Math.max(0, deadline - now), f = r / (base * 1000);
      bar.style.width = f * 100 + "%";
      timer.className = "timer" + (f < 0.25 ? " danger" : f < 0.5 ? " warn" : "");
      if (r <= 0) { timerId = 0; if (!warned) { warned = true; slow++; toast("⏰ ¡Ándale! 時間切れ（★の「速さ」が減ります）"); } return; }
      timerId = requestAnimationFrame(loop);
    };
    timerId = requestAnimationFrame(loop);
  }

  function intro() {
    npcBox.innerHTML = "";
    npcBox.append(h("div", {html: charSVG(m.char)}), h("div", {class: "bubble"}, h("div", {class: "name"}, `Nivel ${m.level}`), h("div", {style: {fontWeight: 800, fontSize: "18px"}}, m.title), h("div", {class: "ja"}, `相手：${ch.name}（${m.npc}）`)));
    body.innerHTML = "";
    body.append(h("div", {class: "actions"},
      h("p", {class: "muted"}, "相手の言葉は音声で流れます（文字はぼかしてあります）。🔁で何度でも聞けます。字幕やヒントを使うと★が1つ減ります。"),
      micOn() ? h("p", {class: "muted"}, "🎤 マイクで返事を言おう。言いたいことは日本語で出ます。") : h("p", {class: "muted"}, "選択肢から返事を選んで、声に出して言おう。"),
      h("button", {class: "btn main", type: "button", onclick: () => { phase = "talk"; step(); }}, "¡Empezamos! はじめる")));
  }

  async function step() {
    ngCount = 0; showChoices = !micOn();
    const s = m.steps[si];
    body.innerHTML = "";
    timer.firstChild.style.width = "100%"; timer.className = "timer";
    await npcSay(s.npc_es, s.npc_ja);
    if (gone) return;
    drawAnswer();
    startTimer();
  }

  function useHint() {
    if (!subtitles) { hints++; subtitles = true; sfx.pop(); }
    const s = m.steps[si];
    drawNpc(s.npc_es, s.npc_ja, false);
    drawAnswer();
  }

  function drawAnswer() {
    const s = m.steps[si];
    body.innerHTML = "";
    const tools = h("div", {class: "row", style: {justifyContent: "center", marginTop: "4px"}},
      h("button", {class: "btn small ghost", type: "button", onclick: () => npcSay(s.npc_es, s.npc_ja)}, "🔁 もう一度"),
      subtitles ? null : h("button", {class: "btn small ghost", type: "button", onclick: useHint}, "💡 字幕・ヒント（★−1）"));
    body.append(tools);
    const acts = h("div", {class: "actions"});
    if (!showChoices) {
      const good = s.replies.filter(r => !r.bad);
      acts.append(h("div", {class: "muted", style: {fontWeight: 800}}, "こう言ってみよう（どれか1つ）："));
      acts.append(h("div", {class: "say-list"}, good.map(r => h("div", {class: "suggest"}, h("div", {style: {fontWeight: 800}}, r.ja), subtitles ? h("div", {class: "es"}, r.es) : null, subtitles && r.yomi ? h("div", {class: "yomi"}, r.yomi) : null))));
      acts.append(h("button", {class: "btn main mic", type: "button", onclick: e => doMic(e.currentTarget)}, "🎤 タップして返事を言う"));
      acts.append(h("button", {class: "linkish", type: "button", onclick: () => { if (!subtitles) { hints++; subtitles = true; } showChoices = true; drawNpc(s.npc_es, s.npc_ja, false); drawAnswer(); }}, "選択肢で答える（ヒントあつかい）"));
    } else {
      acts.append(h("div", {class: "muted", style: {fontWeight: 800}}, "返事を選んで、声に出して言おう："));
      acts.append(h("div", {class: "say-list"}, shuffle(s.replies).map(r => h("button", {class: "btn say", type: "button", onclick: () => answer(r)},
        h("span", {class: "es"}, r.es), subtitles ? h("span", {class: "muted"}, r.ja) : null))));
    }
    body.append(acts);
  }

  async function doMic(btn) {
    btn.classList.add("listening"); btn.textContent = "👂 聞いています… 話して！";
    const pause = deadline - performance.now(); stopTimer();
    const r = await listen(8000);
    if (gone) return;
    if (r.error) {
      toast(micErrorText(r.error));
      if (!micOn() || r.error === "network") showChoices = true;
      drawAnswer(); deadline = performance.now() + pause; resumeTimer();
      return;
    }
    const s = m.steps[si];
    let best = null;
    for (const rep of s.replies) {
      const j = judge(r.alts, [rep.es, ...(rep.accept || [])]);
      if (!best || j.score > best.j.score) best = {rep, j};
    }
    if (best && best.j.score >= 0.8) return answer(best.rep, best.j.heard);
    mistakes++; ngCount++;
    sfx.ng();
    toast(`¡Otra vez! 聞こえた言葉:「${(r.alts || [""])[0]}」`);
    if (ngCount >= 2) { showChoices = true; toast("選択肢を出しました（★の「正確さ」が減っています）"); }
    drawAnswer(); deadline = performance.now() + pause; resumeTimer();
  }
  function resumeTimer() {
    const bar = timer.firstChild; let warned = false;
    const loop = now => {
      const r = Math.max(0, deadline - now), f = r / (base * 1000);
      bar.style.width = f * 100 + "%";
      if (r <= 0) { timerId = 0; if (!warned) { warned = true; slow++; toast("⏰ 時間切れ（★の「速さ」が減ります）"); } return; }
      timerId = requestAnimationFrame(loop);
    };
    if (deadline > performance.now()) timerId = requestAnimationFrame(loop);
  }

  async function answer(r, heard) {
    stopTimer();
    body.innerHTML = "";
    log.append(h("div", {class: "me-bubble"}, h("span", {class: "es"}, r.es), h("span", null, r.ja)));
    const s = m.steps[si];
    // 相手の言葉を履歴に出すのは、場面が進むときだけ（同じ場面をやり直すときに字幕が漏れないように）
    if (!r.bad) log.insertBefore(h("div", {class: "old muted"}, `${ch.name}: ${s.npc_es}`), log.lastChild);
    log.scrollTop = log.scrollHeight;
    if (r.bad) {
      mistakes++;
      sfx.ng();
      await npcSay(r.react_es, r.react_ja, {show: true});
      if (gone) return;
      await new Promise(res => setTimeout(res, 500));
      // もう一回同じ場面から
      await npcSay(s.npc_es, s.npc_ja);
      if (gone) return;
      drawAnswer(); startTimer();
      return;
    }
    sfx.ok();
    await speak(r.es);
    if (gone) return;
    if (r.next == null) return finish();
    si = r.next;
    subtitles = false;
    step();
  }

  function finish() {
    phase = "done"; stopTimer();
    const stars = Math.max(1, 3 - (mistakes > 0 ? 1 : 0) - (hints > 0 ? 1 : 0) - (slow > 0 ? 1 : 0));
    const prev = S.missions[m.id] || {stars: 0, plays: 0};
    const first = !prev.stars;
    S.missions[m.id] = {stars: Math.max(prev.stars || 0, stars), plays: (prev.plays || 0) + 1};
    if (first) S.stats.missionsCleared++;
    save();
    const xp = addXP((first ? 30 : 10) + stars * 10, {mission: 1});
    body.innerHTML = "";
    timer.firstChild.style.width = "0%";
    drawNpc("¡Muchas gracias! ¡Hasta pronto!", "ありがとう！またね！", false, {show: true});
    const sEl = h("div", {class: "result-stars"});
    for (let i = 0; i < 3; i++) {
      const on = i < stars;
      const sp = h("span", {style: {animationDelay: `${i * 0.25}s`, color: on ? "var(--gold)" : "var(--line)"}}, "★");
      sEl.append(sp);
      if (on) setTimeout(() => !gone && sfx.star(i), 250 * i + 100);
    }
    body.append(h("div", {class: "done-box"},
      h("h2", null, "¡Misión cumplida!"), sEl,
      h("p", {class: "muted"}, `${slow ? "⏰ 時間切れあり" : "⚡ 速さ ◎"}　${mistakes ? "❌ まちがい " + mistakes + "回" : "🎯 正確さ ◎"}　${hints ? "💡 ヒント使用" : "🙈 ヒントなし ◎"}`),
      h("p", {style: {fontWeight: 800}}, `+${xp} XP`)));
    confetti(stars * 20);
    setTimeout(() => !gone && sfx.fanfare(), 900);
    if (m.id === "m-tacos" && first) setTimeout(() => celebrate({emoji: "🌮", title: "¡Primer pedido!", sub: "初めての注文、できました！"}), 1800);
    body.append(h("div", {class: "actions"},
      stars < 3 ? h("button", {class: "btn main", type: "button", onclick: () => window.dispatchEvent(new HashChangeEvent("hashchange"))}, "もう一回（★3をねらう）") : null,
      h("button", {class: "btn ghost", type: "button", onclick: () => go("mision")}, "ミッションの一覧へ")));
  }

  intro();
  return () => { gone = true; stopTimer(); stopListen(); stopSpeak(); };
}
