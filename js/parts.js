// 分解表示：答えの下に「単語ごとの意味」と「文法メモ1行」を出す
// データ：フレーズ・型ドリルの "parts": [["Quiero","ほしい"], ...] と "gram": "…"
// 単語のチップを押すと、その単語だけ読み上げる
import {h} from "./core.js";
import {speak} from "./speech.js";

export function partsView(item) {
  if (!item || (!item.parts && !item.gram)) return null;
  return h("div", {class: "parts"},
    item.parts && item.parts.length > 1 ? h("div", {class: "parts-row"},
      item.parts.map(([es, ja]) => h("button", {
        class: "part", type: "button", "aria-label": `${es}：${ja}（押すと読み上げ）`,
        onclick: e => { e.stopPropagation(); speak(es); },
      }, h("span", {class: "part-es"}, es), h("span", {class: "part-ja"}, ja)))) : null,
    item.gram ? h("div", {class: "gram"}, "💡 " + item.gram) : null);
}
