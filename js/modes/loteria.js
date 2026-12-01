// モード1「Lotería（ロテリア）」フレーズカード ／ 「今日の復習」
import {S, C, h, save, shuffle, dueItems, newLeft, grade, addXP, levelUnlocked} from "../core.js";
import {speak} from "../speech.js";
import {sfx} from "../sfx.js";
import {confetti, floatXP} from "../fx.js";
import {partsView} from "../parts.js";

const ART = ["#00A6A6", "#E4007C", "#F2A900", "#7AC142", "#B34FA0", "#FF6B35", "#3D7CC9"];
const KIND = {phrase: "FRASE", word: "PALABRA", drill: "PATRÓN", story: "MI HISTORIA"};
const FALLBACK = {phrase: "💬", word: "🔤", drill: "⚡", story: "📖"};
const SCOPES = [["all", "ぜんぶ"], ["phrase", "フレーズ"], ["word", "単語"], ["story", "私の話"]];
function colorOf(s) { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return ART[x % ART.length]; }

export function render(view, param, name) {
  const isReview = name === "review";
  let queue = [], revealed = false, firstSeen = new Set();

  function pool() {
    return [...C.items.values()].filter(i => levelUnlocked(i.level) && (isReview || i.type !== "drill") && (isReview || S.lot.scope === "all" || i.type === S.lot.scope));
  }
  function build(extra) {
    const p = pool();
    const ids = new Set(p.map(i => i.id));
    const due = shuffle(dueItems(i => ids.has(i.id)));
    let fresh = [];
    if (!isReview) {
      const n = extra ? S.settings.newPerDay : newLeft();
      fresh = p.filter(i => !S.srs[i.id]).sort((a, b) => a.level - b.level || (a.type === "story") - (b.type === "story") || a.no - b.no).slice(0, n);
    }
    queue = due.concat(fresh);
    revealed = false;
  }

  function rate(good, btn) {
    const c = queue.shift();
    const isNew = !S.srs[c.id];
    grade(c.id, good);
    if (good) {
      const n = addXP(isNew ? 2 : 3, {cards: 1});
      sfx.ok(); floatXP(n, btn);
      if (S.srs[c.id].box >= 3) confetti(14);
    } else {
      addXP(1, {cards: 1});
      sfx.ng();
      queue.push(c); // 間違えたものはすぐ再出題
    }
    if (isNew) S.stats.cardsSeen++;
    save();
    revealed = false;
    draw();
  }

  function reveal() {
    revealed = true;
    draw();
    const c = queue[0];
    if (c) speak(c.es);
    sfx.pop();
  }

  const top = h("div");
  const stage = h("div", {style: {display: "flex", flexDirection: "column", flex: 1}});
  view.append(top, stage);

  function drawTop() {
    top.innerHTML = "";
    if (isReview) {
      top.append(h("p", {class: "muted center"}, "間違えた所・忘れかけた所をもう一度。覚えたものは 1→2→4→8→16 日後にまた出ます。"));
    } else {
      top.append(h("div", {class: "chips", role: "group", "aria-label": "カードの種類"}, SCOPES.map(([k, ja]) =>
        h("button", {class: "chip", type: "button", "aria-pressed": String(S.lot.scope === k), onclick: () => { S.lot.scope = k; save(); build(false); drawTop(); draw(); }}, ja))));
    }
    top.append(h("div", {class: "toggle-row"},
      h("button", {class: "chip", type: "button", "aria-pressed": String(S.lot.dir === "ja2es"), onclick: () => { S.lot.dir = "ja2es"; save(); revealed = false; drawTop(); draw(); }}, "日本語 → スペイン語"),
      h("button", {class: "chip", type: "button", "aria-pressed": String(S.lot.dir === "es2ja"), onclick: () => { S.lot.dir = "es2ja"; save(); revealed = false; drawTop(); draw(); }}, "スペイン語 → 日本語")));
  }

  function draw() {
    stage.innerHTML = "";
    if (!queue.length) {
      stage.append(h("div", {class: "done-box"},
        h("div", {class: "e"}, "🎉"), h("h2", null, "¡Lotería!"),
        h("p", null, isReview ? "今日の復習はおしまい！" : "今日はここまで！ また明日、復習が出てきます。")));
      const acts = h("div", {class: "actions"});
      if (!isReview) acts.append(h("button", {class: "btn main", type: "button", onclick: () => { build(true); draw(); }}, `新しいカードをもう${S.settings.newPerDay}枚`));
      acts.append(h("button", {class: "btn ghost", type: "button", onclick: () => { location.hash = "#/"; }}, "広場にもどる"));
      stage.append(acts);
      return;
    }
    const c = queue[0];
    const frontJa = S.lot.dir === "ja2es";
    const emoji = c.emoji || FALLBACK[c.type];
    const card = h("div", {class: "loteria"},
      h("div", {class: "lot-no", "aria-label": "カード番号"}, String(c.no || "★")),
      h("div", {class: "lot-kind"}, KIND[c.type]),
      h("div", {class: "lot-art", style: {"--art": colorOf(c.cat || c.type)}}, h("span", {"aria-hidden": "true"}, emoji)),
      frontJa ? h("div", {class: "lot-q"}, c.ja) : h("div", {class: "lot-q es"}, c.es));
    if (revealed) {
      card.append(h("div", {class: "lot-ans"},
        frontJa ? h("div", {class: "es"}, c.es) : h("div", {class: "ja"}, c.ja),
        c.yomi ? h("div", {class: "yomi"}, "読み（目安）: " + c.yomi) : null,
        partsView(c)));
    }
    if (revealed || !frontJa) card.append(h("button", {class: "speak-btn", type: "button", onclick: () => speak(c.es)}, "🔊 もう一度聞く"));
    card.append(h("div", {class: "lot-banner"}, `Nivel ${c.level} · ${c.cat || ""}`));
    stage.append(card);

    const acts = h("div", {class: "actions"});
    if (!revealed) {
      acts.append(h("div", {class: "muted center"}, frontJa ? "声に出して言ってから、答えを見よう" : "意味を思い浮かべてから、答えを見よう"));
      acts.append(h("button", {class: "btn main", type: "button", onclick: reveal}, "答えを見る"));
    } else {
      acts.append(h("div", {class: "row", style: {marginTop: 0}},
        h("button", {class: "btn ng", type: "button", onclick: e => rate(false, e.currentTarget)}, "もう一度", h("span", {class: "sub"}, "すぐまた出る")),
        h("button", {class: "btn ok", type: "button", onclick: e => rate(true, e.currentTarget)}, "わかった！", h("span", {class: "sub"}, nextText(c)))));
    }
    acts.append(h("div", {class: "left"}, `残り ${queue.length} 枚`));
    stage.append(acts);
    if (!frontJa && !revealed && !firstSeen.has(c.id)) { firstSeen.add(c.id); speak(c.es); }
  }
  function nextText(c) { const s = S.srs[c.id]; const box = Math.min((s ? s.box : 0) + 1, 5); return [0, 1, 2, 4, 8, 16][box] + "日後"; }

  const onKey = e => {
    if (!queue.length || e.target.closest("input,textarea")) return;
    if (!revealed && (e.key === " " || e.key === "Enter")) { e.preventDefault(); reveal(); }
    else if (revealed && e.key === "1") rate(false);
    else if (revealed && e.key === "2") rate(true);
  };
  document.addEventListener("keydown", onKey);
  build(false); drawTop(); draw();
  return () => document.removeEventListener("keydown", onKey);
}
