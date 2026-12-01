// 分解表示：答えの下に「単語ごとの意味」と「文法メモ1行」を出す
// データ：フレーズ・型ドリルの
//   "parts": [["estudiante","学生","student"], ...]  … 3つめは英語の似た単語（語源が同じなど。無くてよい）
//   "gram": "…"                                      … 文法メモ1行
//   "en": "I'm a student.", "en_note": "…"           … 英語の文と「同じ所・違う所」
// 単語のチップを押すと、その単語だけ読み上げる。英語は設定「英語と比べる」でオン・オフ
import {S, h} from "./core.js";
import {speak} from "./speech.js";

export function partsView(item) {
  if (!item || (!item.parts && !item.gram && !item.en)) return null;
  const en = S.settings.english !== false;
  return h("div", {class: "parts"},
    item.parts && item.parts.length > 1 ? h("div", {class: "parts-row"},
      item.parts.map(([es, ja, eng]) => h("button", {
        class: "part", type: "button", "aria-label": `${es}：${ja}${en && eng ? "（英語 " + eng + "）" : ""}（押すと読み上げ）`,
        onclick: e => { e.stopPropagation(); speak(es); },
      }, h("span", {class: "part-es"}, es), h("span", {class: "part-ja"}, ja), en && eng ? h("span", {class: "part-en"}, "≈ " + eng) : null))) : null,
    item.gram ? h("div", {class: "gram"}, "💡 " + item.gram) : null,
    en && item.en ? h("div", {class: "gram en"}, h("b", {class: "en-tag"}, "EN"), " ", h("span", {class: "en-s"}, item.en), item.en_note ? h("span", null, " ── " + item.en_note) : null) : null);
}
