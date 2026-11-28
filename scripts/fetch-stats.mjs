// Lấy số liệu CÔNG KHAI: bản mới nhất của QZ MEP (manifest cập nhật công khai) + số liệu GitHub của chủ trang.
// Ghi data/stats.json. Lỗi nguồn nào → giữ nguyên giá trị cũ của nguồn đó (không làm hỏng hình).
import { readFile, writeFile } from "node:fs/promises";

const OWNER = process.env.PROFILE_OWNER || process.env.GITHUB_REPOSITORY_OWNER || "Quiz99";
const TOKEN = process.env.GITHUB_TOKEN || "";
const MANIFEST = "https://qzmep.smartnest.io.vn/updates/latest.json";
const FILE = new URL("../data/stats.json", import.meta.url);

let prev = {};
try { prev = JSON.parse(await readFile(FILE, "utf8")); } catch { /* lần đầu */ }
const out = { ...prev };

async function getJson(url, init = {}) {
  const r = await fetch(url, { ...init, headers: { "user-agent": "profile-assets", ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
}

// 1) bản phát hành mới nhất (manifest công khai: chỉ lấy version + released, bỏ mọi trường khác)
try {
  const m = await getJson(MANIFEST, { signal: AbortSignal.timeout(20000) });
  if (/^\d+\.\d+\.\d+$/.test(m.version) && /^\d{4}-\d{2}-\d{2}$/.test(m.released || "")) {
    out.version = m.version;
    out.released = m.released;
  } else console.warn("::warning::manifest sai định dạng — giữ bản cũ");
} catch (e) { console.warn(`::warning::manifest: ${e.message} — giữ bản cũ`); }

// 2) số liệu GitHub công khai (repo public, follower, sao, đóng góp 12 tháng — chỉ phần công khai)
try {
  const h = TOKEN ? { authorization: `Bearer ${TOKEN}` } : {};
  const u = await getJson(`https://api.github.com/users/${OWNER}`, { headers: h });
  let stars = 0;
  for (let page = 1; page <= 5; page++) {
    const repos = await getJson(`https://api.github.com/users/${OWNER}/repos?type=owner&per_page=100&page=${page}`, { headers: h });
    stars += repos.filter((r) => !r.fork).reduce((s, r) => s + r.stargazers_count, 0);
    if (repos.length < 100) break;
  }
  out.publicRepos = u.public_repos;
  out.followers = u.followers;
  out.stars = stars;
  out.since = (u.created_at || "").slice(0, 4);
  if (TOKEN) {
    const g = await getJson("https://api.github.com/graphql", {
      method: "POST",
      headers: { ...h, "content-type": "application/json" },
      body: JSON.stringify({ query: `query($l:String!){user(login:$l){contributionsCollection{contributionCalendar{totalContributions}}}}`, variables: { l: OWNER } }),
    });
    const n = g?.data?.user?.contributionsCollection?.contributionCalendar?.totalContributions;
    if (Number.isInteger(n)) out.contributions = n;
  }
} catch (e) { console.warn(`::warning::github: ${e.message} — giữ số liệu cũ`); }

out.updated = new Date().toISOString().slice(0, 10);
await writeFile(FILE, JSON.stringify(out, null, 2) + "\n");
console.log(out);
