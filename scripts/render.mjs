// Vẽ lại SVG từ mẫu assets/src/*.svg ({{TOKEN}}) + data/stats.json + data/meta.json, và dựng assets/stats.svg.
import { readFile, writeFile, readdir } from "node:fs/promises";

const dir = (p) => new URL(p, import.meta.url);
const read = async (p, d) => { try { return JSON.parse(await readFile(dir(p), "utf8")); } catch { return d; } };
const stats = await read("../data/stats.json", {});
const meta = await read("../data/meta.json", {});

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const num = (n) => (Number.isFinite(n) ? new Intl.NumberFormat("vi-VN").format(n) : "—");
const released = stats.released || "—";
const tokens = {
  VERSION: stats.version || "—",
  RELEASED: released,
  YEAR: released.slice(0, 4) || String(new Date().getFullYear()),
  PYTEST: meta.pytest ?? "—",
  XUNIT: meta.xunit ?? "—",
  GOLDEN: meta.golden ?? "—",
};

// 1) mẫu → hình
for (const f of (await readdir(dir("../assets/src/"))).filter((x) => x.endsWith(".svg"))) {
  let s = await readFile(dir(`../assets/src/${f}`), "utf8");
  s = s.replace(/\{\{(\w+)\}\}/g, (_, k) => esc(tokens[k] ?? "—"));
  await writeFile(dir(`../assets/${f}`), s);
}

// 2) thẻ thống kê
const tiles = [
  ["PHIÊN BẢN MỚI NHẤT", `v${tokens.VERSION}`, "#22f0ff"],
  ["PHÁT HÀNH", released, "#d7ff37"],
  ["REPO CÔNG KHAI", num(stats.publicRepos), "#ff2bd6"],
  ["NGƯỜI THEO DÕI", num(stats.followers), "#22f0ff"],
  ["SAO", num(stats.stars), "#d7ff37"],
  ["ĐÓNG GÓP 12 THÁNG", num(stats.contributions), "#ff2bd6"],
];
const W = 1200, H = 210, cw = 176, gap = 12, x0 = 30;
const cards = tiles.map(([k, v, c], i) => {
  const x = x0 + i * (cw + gap);
  return `<rect x="${x}" y="40" width="${cw}" height="110" rx="10" fill="#0a1030" stroke="${c}" stroke-width="1.5"/>
    <text x="${x + cw / 2}" y="74" text-anchor="middle" font-size="10" letter-spacing="1.5" fill="#7d8bb0">${esc(k)}</text>
    <text x="${x + cw / 2}" y="122" text-anchor="middle" font-size="${v.length > 9 ? 22 : 32}" font-weight="700" fill="${c}">${esc(v)}</text>`;
}).join("\n    ");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Số liệu: bản ${esc(tokens.VERSION)} phát hành ${esc(released)}; ${num(stats.publicRepos)} repo công khai; ${num(stats.followers)} người theo dõi; ${num(stats.contributions)} đóng góp 12 tháng">
  <rect width="${W}" height="${H}" rx="14" fill="#030712"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="none" stroke="#1b2a55" stroke-width="2"/>
  <g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">
    <text x="30" y="26" font-size="12" letter-spacing="3" font-weight="700" fill="#22f0ff">// LIVE STATS</text>
    ${cards}
    <text x="30" y="184" font-size="11" fill="#7d8bb0">Cập nhật tự động mỗi ngày · cập nhật lần cuối ${esc(stats.updated || "—")} · chỉ tính dữ liệu công khai</text>
  </g>
</svg>
`;
await writeFile(dir("../assets/stats.svg"), svg);
console.log("render xong", tokens);
