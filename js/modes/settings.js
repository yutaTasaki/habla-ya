// 設定 ／ バッジ一覧
import {S, C, h, go, save, exportText, replaceState, resetState, syncStory, BADGES, RANKS, localDate} from "../core.js";
import {speak, voiceName, srSupported, pickVoice} from "../speech.js";
import {sfx} from "../sfx.js";
import {ask, toast} from "../fx.js";

export function render(view, param, name) {
  if (name === "badges") return badges(view);
  const st = S.settings;
  const row = (label, sub, control) => h("div", {class: "set-row"}, h("div", {class: "lbl"}, label, sub ? h("small", null, sub) : null), control);
  const stepper = (key, min, max, unit = "") => {
    const val = h("b", null, String(st[key]) + unit);
    const set = v => { st[key] = Math.max(min, Math.min(max, v)); val.textContent = st[key] + unit; save(); sfx.tap(); };
    return h("div", {class: "stepper"}, h("button", {type: "button", "aria-label": "へらす", onclick: () => set(st[key] - 1)}, "−"), val, h("button", {type: "button", "aria-label": "ふやす", onclick: () => set(st[key] + 1)}, "＋"));
  };
  const sw = (key, after) => { const c = h("input", {type: "checkbox", class: "switch", role: "switch"}); c.checked = !!st[key]; c.addEventListener("change", () => { st[key] = c.checked; save(); after && after(c.checked); }); return c; };

  const rate = h("input", {type: "range", min: "0.5", max: "1.2", step: "0.05", value: String(st.rate), "aria-label": "読み上げの速さ"});
  const rateOut = h("output", null, Number(st.rate).toFixed(2));
  rate.addEventListener("input", () => { st.rate = Number(rate.value); rateOut.textContent = st.rate.toFixed(2); save(); });
  rate.addEventListener("change", () => speak("Hola, ¿cómo estás?"));

  const theme = h("select", {"aria-label": "画面の色"}, [["", "端末に合わせる"], ["light", "昼（クリーム色）"], ["dark", "夜（紺色）"]].map(([v, t]) => { const o = h("option", {value: v}, t); if ((st.theme || "") === v) o.selected = true; return o; }));
  theme.addEventListener("change", () => { st.theme = theme.value; document.documentElement.dataset.theme = st.theme; save(); });

  view.append(h("section", {class: "panel"},
    row("1日の新しいカードの数", "フレーズカードで、1日に新しく出す枚数", stepper("newPerDay", 1, 50, "枚")),
    row("制限時間の初期値", "型ドリルの最初の秒数（正解が続くと最大2秒短くなる）。会話は3倍", stepper("timer", 3, 15, "秒")),
    row("マイク判定", srSupported ? "オフにすると、答えを見て自分で判定します" : "この端末（ブラウザ）は使えません。自分で判定します", srSupported ? sw("mic") : h("span", {class: "muted"}, "—")),
    row("読み上げの速さ", "初期値 0.85", h("div", {class: "stepper"}, rate, rateOut)),
    row("効果音", null, sw("sound")),
    row("英語と比べる", "答えの分解に、英語の似た単語や「英語と同じ所・違う所」を出します", sw("english")),
    row("画面の色", null, theme),
  ));
  view.append(h("section", {class: "panel"},
    h("h2", null, "🔊 声"),
    h("p", {class: "muted"}, "今の声: " + voiceName()),
    h("button", {class: "btn small ghost", type: "button", onclick: () => { pickVoice(); speak("¡Hola! Bienvenido a México."); }}, "▶ 試しに聞く")));

  // 書き出し・読み込み
  const file = h("input", {type: "file", accept: "application/json,.json", hidden: true});
  file.addEventListener("change", async () => {
    const f = file.files[0]; if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!(await ask("読み込む？", `今のこの端末の進み具合は、ファイルの内容（経験値 ${obj.xp ?? "?"} XP）で置きかわります。`, "読み込む"))) return;
      replaceState(obj); syncStory();
      document.documentElement.dataset.theme = S.settings.theme || "";
      toast("読み込みました！"); go("");
    } catch (e) { toast("読み込めませんでした：" + e.message); }
    file.value = "";
  });
  view.append(h("section", {class: "panel"},
    h("h2", null, "📦 進み具合の書き出し・読み込み"),
    h("p", {class: "muted"}, "スマホとパソコンで進み具合を移せます。①移す前の端末で「書き出す」→ ファイルができる。② そのファイルを移したい端末に送る（AirDrop・メール・LINE・Googleドライブなど）。③ 移したい端末で「読み込む」→ ファイルを選ぶ。"),
    h("div", {class: "row"},
      h("button", {class: "btn teal", type: "button", onclick: exportFile}, "⬇ 書き出す"),
      h("button", {class: "btn navy", type: "button", onclick: () => file.click()}, "⬆ 読み込む")),
    file));

  view.append(h("section", {class: "panel"},
    h("h2", null, "🧪 そのほか"),
    row("全部のレベルを開ける", "お試し用。オンの間はレベルのバッジは出ません", sw("unlockAll")),
    h("button", {class: "btn ng", type: "button", style: {width: "100%", marginTop: "10px"}, onclick: async () => {
      if (await ask("最初からやり直す？", "経験値・復習・バッジなど、この端末の進み具合が全部消えます。先に「書き出す」をしておくと安心です。", "消してやり直す")) {
        resetState(); location.hash = "#/"; location.reload();
      }
    }}, "進み具合を全部消す")));
  view.append(h("p", {class: "muted center"}, `¡Habla Ya!　レベル ${C.levels.length} まで入っています`));
}

function exportFile() {
  const blob = new Blob([exportText()], {type: "application/json"});
  const name = `habla-ya-${localDate()}.json`;
  const fileObj = typeof File === "function" ? new File([blob], name, {type: "application/json"}) : null;
  // スマホでは「共有」から送れると便利。使えなければダウンロード
  if (fileObj && navigator.canShare && navigator.canShare({files: [fileObj]}) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    navigator.share({files: [fileObj], title: name}).catch(() => download(blob, name));
  } else download(blob, name);
}
function download(blob, name) {
  const a = h("a", {href: URL.createObjectURL(blob), download: name});
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("書き出しました：" + name);
}

function badges(view) {
  const got = Object.keys(S.badges).length;
  view.append(h("p", {class: "muted"}, `集めたバッジ ${got} / ${BADGES.length}`));
  view.append(h("div", {class: "badges"}, BADGES.map(b => h("div", {class: "badge" + (S.badges[b.id] ? "" : " off")},
    h("div", {class: "e", "aria-hidden": "true"}, b.emoji), h("b", null, b.ja), h("span", null, b.how), S.badges[b.id] ? h("span", null, S.badges[b.id]) : null))));
  view.append(h("div", {class: "sec-title"}, "Rangos ランク"));
  view.append(h("div", {class: "panel"}, RANKS.map(r => h("div", {class: "set-row"}, h("span", {style: {fontSize: "26px"}}, r.emoji), h("div", {class: "lbl"}, r.es, h("small", null, r.ja)), h("span", {class: "muted"}, r.xp + " XP〜")))));
}
