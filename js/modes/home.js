// ホーム「La Plaza（広場）」
import {S, C, h, go, RANKS, rankOf, streakNow, dailyMissions, dueItems, today, levelUnlocked, levelCleared, levelStars, BADGES} from "../core.js";
import {sfx} from "../sfx.js";

export function render(view) {
  const r = rankOf(), R = RANKS[r], nextR = RANKS[r + 1];
  const pct = nextR ? Math.round((S.xp - R.xp) / (nextR.xp - R.xp) * 100) : 100;
  const t = today();
  const due = dueItems().length;
  const streak = streakNow();

  view.append(
    h("section", {class: "panel"},
      h("div", {class: "hero"},
        h("div", {class: "rank-badge", "aria-hidden": "true"}, R.emoji),
        h("div", {style: {flex: 1}},
          h("div", {class: "muted"}, "今のランク"),
          h("div", {class: "rank"}, R.es, h("small", {class: "muted"}, "  " + R.ja)),
          h("div", {class: "xpbar", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100}, h("i", {style: {width: pct + "%"}})),
          h("div", {class: "muted"}, nextR ? `次の「${nextR.es}」まで あと ${nextR.xp - S.xp} XP` : "最高ランク！ ¡Eres chilango!"))),
      h("div", {class: "stats3"},
        h("div", {class: "stat-box"}, h("b", null, "🔥" + streak), h("span", null, "連続日数 Racha")),
        h("div", {class: "stat-box"}, h("b", null, String(S.xp)), h("span", null, "経験値 XP")),
        h("div", {class: "stat-box"}, h("b", null, "+" + t.xp), h("span", null, "今日のXP")))),
  );

  // 今日の復習
  const rev = h("button", {class: "btn gold review-btn", type: "button", onclick: () => { sfx.tap(); go(due ? "review" : "loteria"); }},
    h("span", {style: {fontSize: "34px"}}, "🃏"),
    h("span", {style: {flex: 1}}, due ? h("span", null, "今日の復習 ", h("span", {class: "big"}, String(due)), " 枚") : h("span", null, "今日の復習は 0 枚 ¡Bien!"),
      h("span", {class: "sub"}, due ? "押すと復習が始まる（間違えた所・忘れかけた所）" : "新しいカードを覚えよう")),
    h("span", null, "▶"));
  view.append(rev);

  // 今日のミッション
  const dm = dailyMissions();
  view.append(h("section", {class: "panel daily"},
    h("h2", null, "🎯 今日のミッション", t.bonus ? h("span", {class: "muted"}, "  全部クリア！ ¡Felicidades!") : h("span", {class: "muted"}, "  全部で +50 XP")),
    h("ul", null, dm.map(m => h("li", {class: m.done ? "done" : ""},
      h("span", {class: "check"}, m.done ? "✔" : ""), h("span", {class: "txt"}, m.ja), h("span", {class: "cnt"}, `${m.have} / ${m.n}`))))));

  // モード
  view.append(h("div", {class: "sec-title"}, "¿Qué hacemos?"));
  const M = (route, cls, ico, name, ja, extra) => h("button", {class: `btn ${cls} mode-btn`, type: "button", onclick: () => { sfx.tap(); go(route); }},
    h("span", {class: "ico", "aria-hidden": "true"}, ico), h("span", {class: "name"}, name), h("span", {class: "ja"}, ja), extra || null);
  view.append(h("div", {class: "modes"},
    h("button", {class: "btn main mode-btn wide", type: "button", onclick: () => { sfx.tap(); go("drill"); }},
      h("span", {class: "ico", "aria-hidden": "true"}, "⚡"),
      h("span", null, h("span", {class: "name"}, "Arma la Frase"), h("br"), h("span", {class: "ja"}, "型ドリル：日本語を見たら、すぐ言う！ ★いちばん大事"))),
    M("loteria", "teal", "🃏", "Lotería", "フレーズカード"),
    M("listen", "navy", "👂", "¿Qué Dijo?", "聞き取り"),
    M("mision", "lime", "🌮", "Misión", "会話ミッション"),
    M("historia", "gold", "📖", "Mi Historia", "私の話"),
  ));

  // レベル
  view.append(h("div", {class: "sec-title"}, "Niveles レベル"));
  view.append(h("div", {class: "levels"}, C.levels.map(L => {
    const open = levelUnlocked(L.level), done = levelCleared(L);
    const ms = (L.missions || []).length * 3;
    return h("div", {class: "lv " + (done ? "done" : open ? "open" : "lock")},
      h("b", null, open ? (done ? "✔ " : "") + L.level : "🔒" + L.level),
      h("span", null, L.title), h("span", {class: "muted"}, `★${levelStars(L.level)}/${ms}`));
  })));
  view.append(h("p", {class: "muted"}, "レベルの型ドリル（10問で7問以上）と会話ミッションを全部クリアすると、次のレベルが開きます。"));

  const got = Object.keys(S.badges).length;
  view.append(h("div", {class: "row"},
    h("button", {class: "btn ghost", type: "button", onclick: () => go("badges")}, `🏅 バッジ ${got}/${BADGES.length}`),
    h("button", {class: "btn ghost", type: "button", onclick: () => go("settings")}, "⚙️ 設定")));
}
