// 会話の相手（オリジナルのキャラクター）。部品を組み合わせて SVG で描く。
// パックの missions[].char にはここの名前（taquero など）を書く。
// ※ tools/check-packs.js がこの一覧を読むので、1行に「  名前: { name:」の形を保つ。
export const CHARS = {
  taquero: { name: "Don Chuy", ja: "屋台のおじさん", skin: "#C98B5B", hair: "#2B1B14", style: "short", hat: "cap", hatColor: "#FFFFFF", mustache: true, shirt: "#E4007C", bg: "#F2A900" },
  taxista: { name: "Don Beto", ja: "タクシー運転手", skin: "#B7774A", hair: "#6B6B6B", style: "short", hat: "cap", hatColor: "#7AC142", glasses: "sun", shirt: "#1B3A6B", bg: "#7AC142" },
  marchanta: { name: "Doña Lupe", ja: "市場のおばさん", skin: "#C48A62", hair: "#231510", style: "bun", earrings: true, shirt: "#00A6A6", bg: "#E4007C" },
  recepcionista: { name: "Mariana", ja: "ホテルの受付", skin: "#D9A47A", hair: "#3B2418", style: "long", earrings: true, shirt: "#1B3A6B", bg: "#00A6A6" },
  chavo: { name: "Diego", ja: "広場で会った若者", skin: "#C1865A", hair: "#1A1210", style: "curly", shirt: "#7AC142", bg: "#1B3A6B" },
  abuelita: { name: "Doña Carmen", ja: "近所のおばあさん", skin: "#D1A07A", hair: "#D8D4CF", style: "bun", glasses: "round", shirt: "#B34FA0", bg: "#F2A900" },
  mesera: { name: "Sofi", ja: "食堂の店員", skin: "#C99064", hair: "#2A1A12", style: "pony", shirt: "#F2A900", bg: "#E4007C" },
  farmaceutica: { name: "Dra. Ana", ja: "薬局の人", skin: "#D8A67F", hair: "#4A2E1F", style: "bob", glasses: "round", shirt: "#FFFFFF", bg: "#00A6A6" },
  amiga: { name: "Valeria", ja: "メキシコの友だち", skin: "#BF8458", hair: "#160E0A", style: "long", band: "#E4007C", shirt: "#F2A900", bg: "#7AC142" },
  policia: { name: "Oficial Ramos", ja: "おまわりさん", skin: "#B98058", hair: "#1B120D", style: "short", hat: "police", hatColor: "#1B3A6B", shirt: "#3D5F99", bg: "#F2A900" },
  vendedor: { name: "Toño", ja: "お店の人", skin: "#C78D60", hair: "#2E1E15", style: "short", mustache: "thin", shirt: "#E4007C", bg: "#00A6A6" },
};

const hairShapes = {
  short: c => `<path d="M34 54c0-18 12-28 26-28s26 10 26 28c-4-8-12-13-26-13s-22 5-26 13z" fill="${c}"/>`,
  bob: c => `<path d="M30 62c-2-24 12-36 30-36s32 12 30 36l-6 6c0-14-2-22-6-26-6 4-16 6-30 4-6 4-10 12-10 22z" fill="${c}"/>`,
  long: c => `<path d="M30 60c-2-22 12-34 30-34s32 12 30 34c2 20 0 34-4 44H34c-4-10-6-24-4-44z" fill="${c}"/><path d="M38 52c4-10 12-14 22-14s18 4 22 14" fill="none"/>`,
  bun: c => `<circle cx="60" cy="24" r="10" fill="${c}"/><path d="M34 56c0-18 12-28 26-28s26 10 26 28c-6-8-14-12-26-12s-20 4-26 12z" fill="${c}"/>`,
  pony: c => `<path d="M84 44c12 4 14 22 6 32-2-10-6-16-10-20z" fill="${c}"/><path d="M34 56c0-18 12-28 26-28s26 10 26 28c-6-8-14-12-26-12s-20 4-26 12z" fill="${c}"/>`,
  curly: c => [42, 52, 62, 72, 80, 36].map((x, i) => `<circle cx="${x}" cy="${i === 5 ? 44 : i % 2 ? 30 : 34}" r="9" fill="${c}"/>`).join("") + `<circle cx="84" cy="44" r="8" fill="${c}"/>`,
};

// キャラクターの SVG を作る。talking=true だと口が動く（CSS の .npc-talk）
export function charSVG(key, opts = {}) {
  const c = CHARS[key] || CHARS.vendedor;
  const back = c.style === "long" ? hairShapes.long(c.hair) : "";
  const front = c.style === "long" ? `<path d="M34 56c0-18 12-28 26-28s26 10 26 28c-6-10-14-14-26-14s-20 4-26 14z" fill="${c.hair}"/>` : hairShapes[c.style](c.hair);
  const hat = c.hat === "cap" ? `<path d="M32 46c0-14 12-22 28-22s28 8 28 22z" fill="${c.hatColor}" stroke="#1B3A6B" stroke-width="2"/><path d="M60 46h34c0 4-4 6-10 6H60z" fill="${c.hatColor}" stroke="#1B3A6B" stroke-width="2"/>`
    : c.hat === "police" ? `<path d="M34 44l4-16h44l4 16z" fill="${c.hatColor}"/><rect x="32" y="42" width="56" height="7" rx="3" fill="#0E2246"/><circle cx="60" cy="35" r="5" fill="#F2A900"/>` : "";
  const band = c.band ? `<path d="M36 46c8-8 16-10 24-10s16 2 24 10" stroke="${c.band}" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="80" cy="42" r="5" fill="#F2A900"/><circle cx="80" cy="42" r="2" fill="${c.band}"/>` : "";
  const glasses = c.glasses === "sun" ? `<rect x="41" y="56" width="16" height="9" rx="3" fill="#1B3A6B"/><rect x="63" y="56" width="16" height="9" rx="3" fill="#1B3A6B"/><path d="M57 59h6" stroke="#1B3A6B" stroke-width="2"/>`
    : c.glasses === "round" ? `<circle cx="49" cy="61" r="7" fill="none" stroke="#1B3A6B" stroke-width="2"/><circle cx="71" cy="61" r="7" fill="none" stroke="#1B3A6B" stroke-width="2"/><path d="M56 61h8" stroke="#1B3A6B" stroke-width="2"/>` : "";
  const eyes = c.glasses === "sun" ? "" : `<g class="npc-eyes"><circle cx="49" cy="61" r="3.6" fill="#1B120D"/><circle cx="71" cy="61" r="3.6" fill="#1B120D"/><circle cx="50.2" cy="59.8" r="1.2" fill="#fff"/><circle cx="72.2" cy="59.8" r="1.2" fill="#fff"/></g>`;
  const brows = `<path d="M43 52q6-4 12 0M65 52q6-4 12 0" stroke="${c.hair === "#D8D4CF" ? "#9A948C" : c.hair}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  const mustache = c.mustache === true ? `<path d="M46 74c6-6 10-4 14-1 4-3 8-5 14 1-4 4-9 4-14 1-5 3-10 3-14-1z" fill="${c.hair}"/>`
    : c.mustache === "thin" ? `<path d="M50 73q10-4 20 0" stroke="${c.hair}" stroke-width="2.5" fill="none" stroke-linecap="round"/>` : "";
  const ear = `<ellipse cx="34" cy="64" rx="5" ry="7" fill="${c.skin}"/><ellipse cx="86" cy="64" rx="5" ry="7" fill="${c.skin}"/>`;
  const earrings = c.earrings ? `<circle cx="34" cy="73" r="3" fill="#F2A900"/><circle cx="86" cy="73" r="3" fill="#F2A900"/>` : "";
  const coat = c.shirt === "#FFFFFF" ? `<path d="M60 96l-8 24M60 96l8 24" stroke="#C9D3E3" stroke-width="2"/>` : `<path d="M50 96q10 8 20 0" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="3"/>`;
  return `<svg class="npc ${opts.talking ? "npc-talk" : ""}" viewBox="0 0 120 120" role="img" aria-label="${c.name}（${c.ja}）">
<circle cx="60" cy="60" r="58" fill="${c.bg}"/><circle cx="60" cy="60" r="58" fill="url(#npcDots)" opacity=".25"/>
<defs><pattern id="npcDots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="1.6" fill="#fff"/></pattern><clipPath id="npcClip"><circle cx="60" cy="60" r="58"/></clipPath></defs>
<g clip-path="url(#npcClip)">${back}
<path d="M16 124c4-22 22-32 44-32s40 10 44 32z" fill="${c.shirt}" stroke="#1B3A6B" stroke-width="2"/>${coat}
<rect x="53" y="80" width="14" height="14" rx="5" fill="${c.skin}"/>
${ear}<circle cx="60" cy="62" r="26" fill="${c.skin}"/>${earrings}
${front}${band}${hat}${brows}${eyes}${glasses}
<circle cx="44" cy="70" r="4" fill="#E4007C" opacity=".22"/><circle cx="76" cy="70" r="4" fill="#E4007C" opacity=".22"/>
${mustache}<path class="npc-mouth" d="M52 78q8 7 16 0" fill="#7A2230" stroke="#5A1520" stroke-width="1.5" stroke-linejoin="round"/></g>
<circle cx="60" cy="60" r="57" fill="none" stroke="#1B3A6B" stroke-width="3"/></svg>`;
}
