// モード5「Mi Historia（私の話）」自分のことを話す文を登録する。登録した文は復習・型ドリルに混ざる
import {S, C, h, go, save, syncStory, addXP, checkBadges, STORY_DEFAULTS} from "../core.js";
import {speak} from "../speech.js";
import {sfx} from "../sfx.js";
import {ask, toast} from "../fx.js";

// 日本語の言い方 → 使える型。pattern はパックの型 id（あれば例文もそこから出す）
const HINTS = [
  {re: /名前|呼んで|ユタ/, es: "Me llamo ___.", ja: "私の名前は〜です", pattern: "pt1-me-llamo", ex: ["Me llamo Yuta."]},
  {re: /歳|才|年齢/, es: "Tengo ___ años.", ja: "私は〜歳です", pattern: "pt1-tengo-anos", ex: ["Tengo treinta años."]},
  {re: /出身|から来|生まれ|日本人|人です/, es: "Soy de ___. / Soy ___.", ja: "〜の出身です／私は〜です", pattern: "pt1-soy", ex: ["Soy de Japón.", "Soy japonés."]},
  {re: /住んで|住む/, es: "Vivo en ___.", ja: "〜に住んでいます", ex: ["Vivo en Tokio."]},
  {re: /仕事|働|職業|会社/, es: "Trabajo en ___. / Soy ___.", ja: "〜で働いています／私は（職業）です", ex: ["Trabajo en casa.", "Soy youtuber."]},
  {re: /作って|作る|動画|ビデオ|YouTube|ユーチューブ|編集|撮/, es: "Hago ___.", ja: "〜を作っています", ex: ["Hago videos para YouTube.", "Edito videos en la noche."]},
  {re: /好き|ハマ|趣味/, es: "Me gusta ___.", ja: "〜が好きです（動詞の原形も入る）", pattern: "pt4-me-gusta", ex: ["Me gusta viajar.", "Me gusta la comida mexicana."]},
  {re: /嫌い|苦手/, es: "No me gusta ___.", ja: "〜は好きではありません", ex: ["No me gusta el café."]},
  {re: /できる|られる|得意/, es: "Puedo ___.", ja: "〜できます", pattern: "pt4-puedo", ex: ["Puedo hablar un poco de español."]},
  {re: /したい|たい$|たいです|ほしい|欲しい/, es: "Quiero ___.", ja: "〜したい／〜がほしい", pattern: "pt4-quiero-verbo", ex: ["Quiero viajar por México."]},
  {re: /つもり|予定|今度|明日|来週|週末/, es: "Voy a ___.", ja: "〜するつもりです", pattern: "pt5-voy-a-verbo", ex: ["Voy a visitar Oaxaca."]},
  {re: /行く|行きます|向かう/, es: "Voy a ___.（場所）", ja: "〜へ行きます", pattern: "pt3-voy", ex: ["Voy a México en marzo."]},
  {re: /昨日|きのう|した$|ました|行った|食べた/, es: "Ayer ___.", ja: "きのう〜した", pattern: "pt5-ayer", ex: ["Ayer comí tacos."]},
  {re: /しなければ|しないと|なきゃ|なくては/, es: "Tengo que ___.", ja: "〜しなければならない", pattern: "pt5-tengo-que", ex: ["Tengo que editar un video."]},
  {re: /必要|いる$|要る/, es: "Necesito ___.", ja: "〜が必要です", pattern: "pt3-necesito", ex: ["Necesito practicar más."]},
  {re: /なぜ|から$|ので|ため|理由|勉強/, es: "Estudio español porque ___.", ja: "〜なのでスペイン語を勉強しています", ex: ["Estudio español porque quiero hablar con mis amigos."]},
  {re: /家族|兄|姉|弟|妹|父|母|子ども/, es: "Tengo ___.", ja: "〜がいます", ex: ["Tengo un hermano.", "Tengo dos hijos."]},
];
// 用意された文（___ を自分のことに変えて使う）
const READY = [
  ["私は〜歳です", "Tengo ___ años.", "テンゴ ___ アニョス"], ["〜に住んでいます", "Vivo en ___.", "ビボ エン ___"],
  ["私はYouTuberです", "Soy youtuber.", "ソイ ジュトゥベル"], ["動画を編集するのが好き", "Me gusta editar videos.", "メ グスタ エディタール ビデオス"],
  ["夜ふかしです", "Me desvelo mucho.", "メ デスベロ ムーチョ"], ["メキシコ料理が大好き", "Me encanta la comida mexicana.", "メ エンカンタ ラ コミダ メヒカーナ"],
  ["辛いのは少し苦手です", "No como muy picante.", "ノ コモ ムイ ピカンテ"], ["初めてのメキシコです", "Es mi primera vez en México.", "エス ミ プリメラ ベス エン メヒコ"],
  ["スペイン語を勉強中です", "Estoy aprendiendo español.", "エストイ アプレンディエンド エスパニョール"], ["友だちを作りたい", "Quiero hacer amigos.", "キエロ アセール アミーゴス"],
  ["〜に行くつもりです", "Voy a ir a ___.", "ボイ ア イル ア ___"], ["あなたの動画を撮ってもいい？", "¿Puedo grabarte para mi video?", "プエド グラバルテ パラ ミ ビデオ"],
];

export function render(view) {
  const draw = () => {
    view.innerHTML = "";
    view.append(h("p", {class: "muted"}, "自分のことを話す文。ここに登録した文は、フレーズカードと型ドリル（Mi Historia）の復習にも出てきます。"));
    view.append(h("div", {class: "row", style: {marginTop: 0}},
      h("button", {class: "btn main", type: "button", onclick: () => edit(null)}, "＋ 文を足す"),
      h("button", {class: "btn teal", type: "button", onclick: () => go("drill/historia")}, "⚡ 練習する")));
    const listBox = h("div");
    (S.story || []).forEach((s, i) => listBox.append(h("div", {class: "panel story-item"},
      h("span", {class: "emo", "aria-hidden": "true"}, s.emoji || "💬"),
      h("div", {style: {flex: 1, minWidth: 0}},
        s.topic ? h("div", {class: "muted", style: {fontWeight: 800}}, s.topic) : null,
        h("div", null, s.ja), h("div", {class: "es"}, s.es || "（スペイン語がまだ）"), s.yomi ? h("div", {class: "yomi"}, s.yomi) : null),
      h("div", {class: "tools"},
        h("button", {class: "icon-btn", type: "button", "aria-label": "聞く", onclick: () => speak(s.es)}, "🔊"),
        h("button", {class: "icon-btn", type: "button", "aria-label": "なおす", onclick: () => edit(i)}, "✏️")))));
    view.append(listBox);
    if (!(S.story || []).length) view.append(h("p", {class: "muted center"}, "まだ文がありません。"));
    view.append(h("button", {class: "linkish", type: "button", onclick: async () => {
      if (await ask("例文をもどす？", "最初に入っていた6つの例文を足しなおします（今の文は消えません）。", "もどす")) {
        for (const d of STORY_DEFAULTS) if (!S.story.some(s => s.id === d.id)) S.story.push({...d});
        save(); syncStory(); draw();
      }
    }}, "最初の例文をもどす"));
  };

  function edit(i) {
    const cur = i == null ? {id: "my-" + Date.now().toString(36), ja: "", es: "", yomi: "", emoji: "💬", custom: true} : {...S.story[i]};
    view.innerHTML = "";
    const ja = h("textarea", {placeholder: "例：週末はカフェで動画を編集します"}, cur.ja);
    const es = h("input", {type: "text", placeholder: "例：Edito videos en un café.", value: cur.es, autocapitalize: "sentences", spellcheck: "false", lang: "es"});
    const yomi = h("input", {type: "text", placeholder: "例：エディト ビデオス エン ウン カフェ（なくてもよい）", value: cur.yomi || ""});
    const emoji = h("input", {type: "text", value: cur.emoji || "💬", maxlength: "4", style: {width: "80px"}});
    const sug = h("div");
    const updateSug = () => {
      sug.innerHTML = "";
      const t = ja.value.trim();
      if (!t) return;
      const hits = HINTS.filter(x => x.re.test(t)).slice(0, 3);
      if (!hits.length) { sug.append(h("p", {class: "muted"}, "近い型が見つかりません。下の「用意された文」から選ぶか、スペイン語を直接入れてください。")); return; }
      sug.append(h("div", {class: "muted", style: {fontWeight: 800}}, "💡 この型で作れそう（タップで下に入る）"));
      for (const x of hits) {
        const pt = x.pattern && C.patterns.get(x.pattern);
        const exs = (pt ? pt.drills.slice(0, 2).map(d => d.es) : []).concat(x.ex).slice(0, 3);
        sug.append(h("div", {class: "suggest"},
          h("div", {class: "es"}, x.es), h("div", {class: "muted"}, x.ja + (pt ? `（レベル${pt.level}の型）` : "")),
          pt && pt.note ? h("div", {class: "muted"}, pt.note) : null,
          exs.map(e => h("button", {class: "ex", type: "button", onclick: () => { es.value = e; es.focus(); }}, "例： " + e))));
      }
    };
    ja.addEventListener("input", updateSug);
    const ready = h("details", null, h("summary", {style: {fontWeight: 800, cursor: "pointer"}}, "📋 用意された文から選ぶ"),
      READY.map(([j, e, y]) => h("button", {class: "ex", type: "button", onclick: () => { if (!ja.value) ja.value = j; es.value = e; yomi.value = y; updateSug(); es.focus(); }}, `${j} → ${e}`)));
    view.append(h("div", {class: "panel"},
      h("h2", null, i == null ? "＋ 自分の文を足す" : "✏️ 文をなおす"),
      h("label", {class: "field"}, "① 言いたいこと（日本語）", ja), sug,
      h("label", {class: "field"}, "② スペイン語（自分で入れる／例をタップ）", es),
      h("div", {class: "muted"}, "「___」の所は自分のことに書きかえてください。"),
      ready,
      h("label", {class: "field"}, "読み（カタカナ・目安）", yomi),
      h("label", {class: "field"}, "絵文字", emoji),
      h("div", {class: "row"},
        h("button", {class: "btn ghost", type: "button", onclick: () => speak(es.value)}, "🔊 聞いてみる"))));
    const acts = h("div", {class: "actions"},
      h("button", {class: "btn main", type: "button", onclick: () => {
        const v = {...cur, ja: ja.value.trim(), es: es.value.trim(), yomi: yomi.value.trim(), emoji: emoji.value.trim() || "💬"};
        if (!v.ja || !v.es) return toast("日本語とスペイン語の両方を入れてください");
        if (v.es.includes("___")) return toast("「___」を自分のことに書きかえてください");
        if (i == null) { S.story.push(v); addXP(10); sfx.ok(); toast("登録しました！ 復習にも出てきます"); }
        else { if (S.story[i].es !== v.es) delete S.srs[v.id]; S.story[i] = v; }
        save(); syncStory(); checkBadges(); draw();
      }}, "保存する"),
      i != null ? h("button", {class: "btn ng", type: "button", onclick: async () => {
        if (await ask("この文を消す？", cur.es)) { S.story.splice(i, 1); delete S.srs[cur.id]; save(); syncStory(); draw(); }
      }}, "この文を消す") : null,
      h("button", {class: "btn ghost", type: "button", onclick: draw}, "やめる"));
    view.append(acts);
    updateSug();
    window.scrollTo(0, 0);
  }
  draw();
}
