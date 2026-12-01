// モード2「Arma la Frase（文を組み立てろ）」型ドリル ★一番大事
// 日本語のお題 → 制限時間内に声に出して言う（マイク判定 or 自分で判定）／並べ替え
import {S, C, h, go, save, shuffle, grade, addXP, unlockedLevels, levelUnlocked, pick} from "../core.js";
import {judge, normalize} from "../judge.js";
import {speak, listen, micOn, srSupported, micErrorText, stopListen} from "../speech.js";
import {sfx} from "../sfx.js";
import {confetti, floatXP, toast} from "../fx.js";
import {partsView} from "../parts.js";

const SET = 10;
const PRAISE = ["¡Bien!", "¡Eso!", "¡Muy bien!", "¡Órale!", "¡Perfecto!", "¡Ándale!", "¡Qué bien!"];

export function render(view, param) {
  if (!param) return list(view);
  if (param === "historia") {
    const items = (S.story || []).filter(s => s.es);
    if (!items.length) { view.append(h("p", {class: "note"}, "「私の話」にまだ文がありません。")); return; }
    return play(view, {id: "historia", es: "Mi Historia", ja: "自分のことを言う", note: "登録した自分の文を、日本語を見てすぐ言えるように。", emoji: "📖", drills: items.map(s => ({...s, accept: s.accept || []})), level: 1});
  }
  const pt = C.patterns.get(param);
  if (!pt || !levelUnlocked(pt.level)) { view.append(h("p", {class: "note"}, "この型はまだ開いていません。")); return; }
  return play(view, pt);
}

function modeToggle(onChange) {
  return h("div", {class: "toggle-row", role: "group", "aria-label": "答え方"},
    h("button", {class: "chip", type: "button", "aria-pressed": String(S.drillMode !== "order"), onclick: () => { S.drillMode = "speak"; save(); onChange(); }}, "🗣️ 声に出す"),
    h("button", {class: "chip", type: "button", "aria-pressed": String(S.drillMode === "order"), onclick: () => { S.drillMode = "order"; save(); onChange(); }}, "🧩 並べ替え（声が出せない所用）"));
}

function list(view) {
  const draw = () => {
    view.innerHTML = "";
    view.append(h("p", {class: "muted"}, "型（文の骨組み）を1つ選んで、単語を入れ替えながら10問。正解が続くとコンボで経験値アップ、制限時間も短くなる！"));
    view.append(modeToggle(draw));
    view.append(h("p", {class: "muted"}, S.drillMode === "order" ? "単語のブロックをタップして、正しい順に並べます。" : micOn() ? "🎤 マイクで判定します（設定でオフにできます）。" : srSupported ? "マイク判定はオフ。答えを見て、自分で「言えた／言えなかった」を押します。" : "この端末はマイク判定が使えないので、答えを見て自分で判定します。"));
    const box = h("div", {class: "plist"});
    for (const L of C.levels) {
      const open = levelUnlocked(L.level);
      box.append(h("div", {class: "sec-title"}, `Nivel ${L.level}`, h("small", {class: "muted"}, "  " + L.title + (open ? "" : "  🔒"))));
      for (const t of L.patterns || []) {
        const p = S.patterns[t.id] || {};
        box.append(h("button", {class: "btn pitem", type: "button", disabled: !open, onclick: () => { sfx.tap(); go("drill/" + t.id); }},
          h("span", {class: "emo", "aria-hidden": "true"}, t.emoji || "⚡"),
          h("span", null, h("span", {class: "es"}, t.es), h("br"), h("span", {class: "muted"}, t.ja)),
          h("span", {class: "meta"}, p.best >= 7 ? h("span", {style: {color: "var(--ok)", fontWeight: 800}}, "✔ クリア") : h("span", {class: "muted"}, "未クリア"), h("br"), h("span", {class: "muted"}, p.best != null ? `最高 ${p.best}/10` : ""))));
      }
    }
    box.append(h("div", {class: "sec-title"}, "Mi Historia", h("small", {class: "muted"}, "  自分の文")));
    box.append(h("button", {class: "btn pitem", type: "button", onclick: () => go("drill/historia")},
      h("span", {class: "emo"}, "📖"), h("span", null, h("span", {class: "es"}, "Mi Historia"), h("br"), h("span", {class: "muted"}, `登録した ${(S.story || []).length} 文で練習`))));
    view.append(box);
  };
  draw();
}

// 並べ替え用：句読点をとった語のブロック（文頭以外の大文字＝名前はそのまま）
function tilesOf(es) {
  return es.replace(/[¿?¡!.,;:"]/g, " ").split(/\s+/).filter(Boolean).map((w, i) => i === 0 && !/^[A-ZÁÉÍÓÚÑ]{2,}/.test(w) && !/^(Yuta|México|Japón|YouTube)$/.test(w) ? w.toLowerCase() : w);
}

function play(view, pt) {
  const order = S.drillMode === "order";
  const base = Number(S.settings.timer) || 5;
  // 復習が来ている問題を先に、残りはまぜる。足りなければくり返す
  const due = pt.drills.filter(d => S.srs[d.id] && S.srs[d.id].due <= Date.now());
  let src = shuffle(due).concat(shuffle(pt.drills.filter(d => !due.includes(d))));
  while (src.length < SET) src = src.concat(shuffle(pt.drills));
  const queue = src.slice(0, SET).map(d => ({d, retry: false}));
  let qi = 0, combo = 0, maxCombo = 0, firstOk = 0, gained = 0, answered = 0;
  let phase = "intro", timerId = 0, deadline = 0, remain = 0, limit = 0, lastTick = -1, triedAgain = false, autoNext = 0;
  let picked = [], bank = [];

  const head = h("div", {class: "pattern-box"}, h("div", {class: "es"}, pt.es), h("div", {class: "ja"}, pt.ja));
  const hud = h("div", {class: "hud"});
  const timer = h("div", {class: "timer", "aria-hidden": "true"}, h("i"));
  const body = h("div", {style: {display: "flex", flexDirection: "column", flex: 1}});
  view.append(head, hud, timer, body);

  function limitNow() { return order ? base * 2 + tilesOf(queue[qi].d.es).length * 1.5 : Math.max(base - 2, base - Math.floor(combo / 3)); }
  function drawHud() {
    hud.innerHTML = "";
    hud.append(h("span", null, `${Math.min(qi + 1, queue.length)} / ${queue.length}`),
      h("span", {class: "muted"}, phase === "ask" ? `⏱ ${limit}秒` : ""),
      h("span", {class: "combo" + (combo > 1 ? " pop" : ""), "aria-live": "polite"}, combo > 1 ? `×${Math.min(combo, 5)} COMBO ${combo}` : ""));
  }
  function stopTimer() { cancelAnimationFrame(timerId); timerId = 0; }
  function startTimer(sec) {
    limit = Math.round(sec * 10) / 10; deadline = performance.now() + sec * 1000; lastTick = -1;
    const bar = timer.firstChild;
    const loop = now => {
      remain = Math.max(0, deadline - now);
      const f = remain / (limit * 1000);
      bar.style.width = (f * 100) + "%";
      timer.className = "timer" + (f < 0.25 ? " danger" : f < 0.5 ? " warn" : "");
      const s = Math.ceil(remain / 1000);
      if (s <= 2 && s !== lastTick && remain > 0) { lastTick = s; sfx.tick(); }
      if (remain <= 0) { timerId = 0; timeUp(); return; }
      timerId = requestAnimationFrame(loop);
    };
    timerId = requestAnimationFrame(loop);
  }

  function intro() {
    phase = "intro";
    body.innerHTML = "";
    const ex = pt.drills[0];
    body.append(h("div", {class: "prompt"},
      h("div", {class: "label"}, "この型のポイント"),
      h("div", null, pt.note),
      ex ? h("div", {class: "answer"}, h("div", {class: "muted"}, "例：" + ex.ja), h("div", {class: "es"}, ex.es), ex.yomi ? h("div", {class: "yomi"}, ex.yomi) : null, partsView(ex)) : null,
      ex ? h("button", {class: "speak-btn", type: "button", onclick: () => speak(ex.es)}, "🔊 例を聞く") : null));
    body.append(h("div", {class: "actions"},
      h("div", {class: "muted center"}, order ? `🧩 並べ替えモード：ブロックを正しい順にタップ（制限時間あり）` : `🗣️ 日本語を見たら、${base}秒以内に声に出して言おう！`),
      h("button", {class: "btn main", type: "button", onclick: ask}, "¡Vámonos! スタート")));
    drawHud();
  }

  function ask() {
    clearTimeout(autoNext);
    phase = "ask"; triedAgain = false;
    const {d} = queue[qi];
    body.innerHTML = "";
    body.append(h("div", {class: "prompt"},
      h("div", {class: "label"}, queue[qi].retry ? "もう一回！ スペイン語で言うと？" : "スペイン語で言うと？"),
      h("div", {class: "q"}, d.ja)));
    const acts = h("div", {class: "actions"});
    if (order) {
      const tiles = tilesOf(d.es);
      const others = shuffle(pt.drills.flatMap(x => tilesOf(x.es))).filter(w => !tiles.some(t => t.toLowerCase() === w.toLowerCase()));
      const extra = [...new Set(others)].slice(0, 2);
      bank = shuffle(tiles.concat(extra)).map((w, i) => ({w, i, used: false}));
      picked = [];
      const slots = h("div", {class: "slots", "aria-label": "ならべた文"});
      const bankEl = h("div", {class: "bank"});
      const redraw = () => {
        slots.innerHTML = ""; bankEl.innerHTML = "";
        picked.forEach((b, k) => slots.append(h("button", {class: "tile", type: "button", onclick: () => { sfx.tap(); b.used = false; picked.splice(k, 1); redraw(); }}, b.w)));
        bank.forEach(b => bankEl.append(h("button", {class: "tile" + (b.used ? " used" : ""), type: "button", disabled: b.used, onclick: () => { sfx.tap(); b.used = true; picked.push(b); redraw(); if (picked.length === tiles.length) checkOrder(); }}, b.w)));
      };
      redraw();
      body.append(slots, bankEl);
      acts.append(h("button", {class: "btn ghost", type: "button", onclick: () => { stopTimer(); finish("ng", "order"); }}, "わからない → 答えを見る"));
    } else if (micOn()) {
      acts.append(h("button", {class: "btn main mic", type: "button", onclick: e => doMic(e.currentTarget)}, "🎤 タップして話す"));
      acts.append(h("button", {class: "btn ghost", type: "button", onclick: selfReveal}, "答えを見る（自分で判定）"));
    } else {
      acts.append(h("div", {class: "muted center"}, "声に出して言ったら、答えを見よう"));
      acts.append(h("button", {class: "btn main", type: "button", onclick: selfReveal}, "言った！ → 答えを見る"));
    }
    body.append(acts);
    startTimer(limitNow());
    drawHud();
  }

  function checkOrder() {
    stopTimer();
    const said = picked.map(b => b.w).join(" ");
    const {d} = queue[qi];
    const ok = [d.es, ...(d.accept || [])].some(t => normalize(t) === normalize(said));
    if (!ok) body.querySelector(".slots").classList.add("shake");
    setTimeout(() => finish(ok ? "ok" : "ng", "order", said), ok ? 0 : 420);
  }

  async function doMic(btn) {
    stopTimer();
    phase = "listening";
    btn.classList.add("listening"); btn.textContent = "👂 聞いています… 話して！";
    const r = await listen(7000);
    if (phase !== "listening") return; // 画面を離れた
    btn.classList.remove("listening");
    if (r.error) {
      toast(micErrorText(r.error));
      if (!micOn() || r.error === "network") return selfReveal(true);
      // 声が聞こえなかった：時間は止めたまま、もう一度か自分で判定
      phase = "ask";
      btn.textContent = "🎤 もう一度話す";
      return;
    }
    const {d} = queue[qi];
    const j = judge(r.alts, [d.es, ...(d.accept || [])]);
    finish(j.result, "mic", j.heard);
  }

  function selfReveal(noTimer) {
    stopTimer();
    phase = "self";
    const {d} = queue[qi];
    body.innerHTML = "";
    body.append(h("div", {class: "prompt"},
      h("div", {class: "label"}, d.ja),
      h("div", {class: "answer"}, h("div", {class: "es"}, d.es), d.yomi ? h("div", {class: "yomi"}, d.yomi) : null, partsView(d)),
      h("button", {class: "speak-btn", type: "button", onclick: () => speak(d.es)}, "🔊 もう一度聞く")));
    body.append(h("div", {class: "actions"},
      h("div", {class: "muted center"}, "同じように言えた？"),
      h("div", {class: "row", style: {marginTop: 0}},
        h("button", {class: "btn ng", type: "button", onclick: () => finish("ng", "self")}, "言えなかった"),
        h("button", {class: "btn ok", type: "button", onclick: e => finish("ok", "self", null, e.currentTarget)}, "言えた！"))));
    speak(d.es);
  }

  function timeUp() {
    if (phase !== "ask") return;
    stopTimer();
    sfx.timeup();
    finish("timeout", order ? "order" : "self");
  }

  function finish(result, how, heard, near) {
    phase = "result";
    const item = queue[qi];
    const {d} = item;
    const good = result === "ok" || result === "casi";
    if (!item.retry) answered++;
    if (good) {
      combo++; maxCombo = Math.max(maxCombo, combo);
      if (!item.retry) firstOk++;
      const mult = Math.min(combo, 5);
      const xp = addXP((result === "ok" ? 10 : 5) * mult, {drill: 1, combo});
      gained += xp;
      S.stats.drillOk++; if (how === "mic") S.stats.micOk++; if (how === "order") S.stats.orderOk++;
      S.stats.maxCombo = Math.max(S.stats.maxCombo, combo);
      combo > 1 && combo % 5 === 0 ? sfx.combo(combo) : result === "ok" ? sfx.ok() : sfx.casi();
      if (result === "ok") confetti(combo >= 5 ? 30 : 16, near ? {x: innerWidth / 2, y: near.getBoundingClientRect().top} : null);
      floatXP(xp, near || hud);
    } else {
      combo = 0;
      addXP(0, {drill: 1});
      if (result !== "timeout") sfx.ng();
      if (!item.retry) queue.push({d, retry: true}); // 間違えたものはすぐ再出題（このセットの最後に）
    }
    if (d.id) grade(d.id, good);
    save();
    if (how === "self" && result !== "timeout") return next(); // 自分で判定したときは、すぐ次へ

    const verdict = {ok: pick(PRAISE), casi: "¡Casi! おしい！", ng: "¡Otra vez! もう一回！", timeout: "⏰ ¡Se acabó el tiempo!"}[result];
    body.innerHTML = "";
    body.append(h("div", {class: "prompt"},
      h("div", {class: "verdict " + (result === "timeout" ? "ng" : result)}, verdict),
      result === "casi" ? h("div", {class: "muted"}, "ほぼ言えています（正解あつかい）") : null,
      result === "timeout" ? h("div", {class: "muted"}, "大丈夫、最後にもう一回出ます") : null,
      heard ? h("div", {class: "heard"}, (how === "mic" ? "聞こえた言葉: " : "あなたの答え: ") + heard) : null,
      h("div", {class: "answer"}, h("div", {class: "muted"}, d.ja), h("div", {class: "es"}, d.es), d.yomi ? h("div", {class: "yomi"}, d.yomi) : null, partsView(d)),
      h("button", {class: "speak-btn", type: "button", onclick: () => speak(d.es)}, "🔊 もう一度聞く")));
    const acts = h("div", {class: "actions"});
    if (result === "ng" && how === "mic") {
      acts.append(h("button", {class: "linkish", type: "button", onclick: () => { undoWrong(); }}, "正しく言えてた（判定のまちがい）"));
    }
    acts.append(h("button", {class: "btn main", type: "button", onclick: next}, qi + 1 < queue.length ? "次へ ▶" : "結果を見る"));
    body.append(acts);
    drawHud();
    speak(d.es).then(() => { if (good && phase === "result") autoNext = setTimeout(() => { if (phase === "result") next(); }, 700); });
  }

  // マイク判定が間違えたとき：正解に直す
  function undoWrong() {
    const last = queue[queue.length - 1];
    if (last && last.retry && last.d === queue[qi].d) queue.pop();
    if (!queue[qi].retry) firstOk++;
    combo++; maxCombo = Math.max(maxCombo, combo);
    S.stats.drillOk++; S.stats.maxCombo = Math.max(S.stats.maxCombo, combo);
    if (queue[qi].d.id) grade(queue[qi].d.id, true);
    gained += addXP(5, {combo});
    sfx.ok();
    next();
  }

  function next() {
    clearTimeout(autoNext);
    qi++;
    if (qi >= queue.length) return result();
    ask();
  }

  function result() {
    phase = "done"; stopTimer();
    timer.firstChild.style.width = "0%";
    const score = firstOk;
    let cleared = false;
    if (pt.id !== "historia") {
      const p = S.patterns[pt.id] || {best: 0, sets: 0};
      cleared = score >= 7 && !(p.best >= 7);
      p.best = Math.max(p.best || 0, score); p.sets = (p.sets || 0) + 1;
      S.patterns[pt.id] = p;
    }
    const bonus = score === SET ? addXP(30) : 0;
    gained += bonus;
    save();
    addXP(0); // バッジ・レベルのカギを確かめる
    body.innerHTML = "";
    hud.innerHTML = "";
    const face = score === SET ? "🏆" : score >= 7 ? "🎉" : score >= 4 ? "💪" : "🌱";
    body.append(h("div", {class: "done-box"},
      h("div", {class: "e"}, face),
      h("h2", null, score === SET ? "¡Perfecto!" : score >= 7 ? "¡Muy bien!" : "¡Sigue así!"),
      h("p", {style: {fontSize: "22px", fontWeight: 800}}, `${score} / ${SET} 問 正解`),
      h("p", {class: "muted"}, `最高コンボ ${maxCombo}　・　+${gained} XP${bonus ? "（満点ボーナス +30）" : ""}`),
      cleared ? h("p", {style: {fontWeight: 800, color: "var(--ok)"}}, "✔ この型をクリア！") : score < 7 && pt.id !== "historia" ? h("p", {class: "muted"}, "7問以上でクリア。もう一回やると、きっと速くなる！") : null));
    if (score >= 7) { confetti(50); sfx.fanfare(); }
    body.append(h("div", {class: "actions"},
      h("button", {class: "btn main", type: "button", onclick: () => window.dispatchEvent(new HashChangeEvent("hashchange"))}, "もう一回（10問）"),
      h("button", {class: "btn ghost", type: "button", onclick: () => go("drill")}, "型の一覧へ")));
  }

  const onKey = e => {
    if (e.target.closest("input,textarea")) return;
    if (phase === "ask" && !order && (e.key === " " || e.key === "Enter")) { e.preventDefault(); selfReveal(); }
    else if (phase === "self" && e.key === "1") finish("ng", "self");
    else if (phase === "self" && e.key === "2") finish("ok", "self");
    else if (phase === "result" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); next(); }
  };
  document.addEventListener("keydown", onKey);
  intro();
  return () => { phase = "gone"; stopTimer(); clearTimeout(autoNext); stopListen(); document.removeEventListener("keydown", onKey); };
}

