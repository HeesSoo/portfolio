#!/usr/bin/env node
// 경량화 기준 측정 — 내려받는 양(번들·글꼴·public 파일)을 표로 출력한다.
// 고치기 전(기준)과 고친 뒤에 같은 명령으로 다시 재서 비교한다. 결과 해석은 tests/perf/baseline.md.
//
// 실행:
//   node tests/perf/measure-bundle.mjs            # 이미 있는 .next 빌드 결과를 잰다
//   node tests/perf/measure-bundle.mjs --build    # npm run build를 먼저 돌리고, 빌드 출력의 라우트 표도 함께 적는다
//   node tests/perf/measure-bundle.mjs --json     # 표 대신 JSON(비교용)
//
// 크기: raw = 파일 그대로, gzip = node zlib gzip 레벨 9, br = brotli 품질 11. kB = 1000바이트(Next 빌드 출력과 같은 단위).
// "First Load JS(계산)"는 app-build-manifest.json의 라우트(layout + page) JS를 gzip으로 더한 값이다(Next 표와 같은 방식).
// 글꼴(woff2)은 이미 압축된 파일이라 전송 크기 = raw로 본다.
// 외부 패키지 없이 node 내장 모듈만 쓴다.
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { brotliCompressSync, brotliDecompressSync, constants, gzipSync } from "node:zlib";

const ROOT = new URL("../../", import.meta.url).pathname;
const NEXT = join(ROOT, ".next");
const args = new Set(process.argv.slice(2));
const asJson = args.has("--json");

let buildTable = null;
if (args.has("--build")) {
  const out = execSync("npm run build", { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const start = out.indexOf("Route (app)");
  buildTable = start >= 0 ? out.slice(start).split("\n").filter((l) => l.trim()).slice(0, 20).join("\n") : null;
}
if (!existsSync(join(NEXT, "app-build-manifest.json"))) {
  console.error(".next 빌드 결과가 없습니다. `npm run build` 뒤에 실행하거나 --build를 붙이세요.");
  process.exit(1);
}

const kb = (n) => `${(n / 1000).toFixed(1)} kB`;
const sizes = (buf) => ({
  raw: buf.length,
  gzip: gzipSync(buf, { level: 9 }).length,
  br: brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
});
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]))
    : [];

// ---------- 1. 라우트별 First Load JS ----------
const appManifest = readJson(join(NEXT, "app-build-manifest.json")).pages;
const loadable = existsSync(join(NEXT, "react-loadable-manifest.json")) ? readJson(join(NEXT, "react-loadable-manifest.json")) : {};
const sizeCache = new Map();
const sizeOf = (rel) => {
  if (!sizeCache.has(rel)) sizeCache.set(rel, sizes(readFileSync(join(NEXT, rel))));
  return sizeCache.get(rel);
};
const routeNames = Object.keys(appManifest).filter((k) => k.endsWith("/page"));
const routes = routeNames.map((name) => {
  const files = [...new Set([...(appManifest["/layout"] ?? []), ...appManifest[name]])];
  const js = files.filter((f) => f.endsWith(".js"));
  const css = files.filter((f) => f.endsWith(".css"));
  const sum = (list, k) => list.reduce((a, f) => a + sizeOf(f)[k], 0);
  return {
    route: name === "/page" ? "/" : name.replace(/\/page$/, ""),
    firstLoadJsGzip: sum(js, "gzip"),
    firstLoadJsRaw: sum(js, "raw"),
    cssGzip: sum(css, "gzip"),
    files: files.length,
  };
});

// ---------- 2. 큰 청크 ----------
const initialFiles = new Set(Object.values(appManifest).flat());
const lazyOf = new Map();
for (const [key, v] of Object.entries(loadable)) for (const f of v.files) lazyOf.set(f, key);
const isPhaser = (buf) => buf.includes('VERSION:"3.') && buf.includes("Phaser v");
const chunkFiles = walk(join(NEXT, "static", "chunks")).filter((f) => f.endsWith(".js"));
const chunks = chunkFiles
  .map((abs) => {
    const rel = relative(NEXT, abs);
    const buf = readFileSync(abs);
    const s = sizeOf(rel);
    const loading = initialFiles.has(rel)
      ? "첫 화면(script 태그)"
      : lazyOf.has(rel)
        ? `지연(dynamic import: ${lazyOf.get(rel)})`
        : /polyfills/.test(rel)
          ? "구형 브라우저만(nomodule)"
          : /\/(framework|main|pages\/)/.test(rel) || /\/main-[0-9a-f]+\.js$/.test(rel)
            ? "pages 라우터용(앱 라우트에서 안 씀)"
            : "기타";
    return { file: rel.replace(/^static\/chunks\//, ""), ...s, phaser: isPhaser(buf.toString("latin1")), loading };
  })
  .sort((a, b) => b.raw - a.raw);
const phaser = chunks.find((c) => c.phaser) ?? null;

// ---------- 3. HTML(첫 화면에 같이 불리는 것) ----------
const htmlOf = (route) => {
  const p = join(NEXT, "server", "app", route === "/" ? "index.html" : `${route.slice(1)}.html`);
  return existsSync(p) ? readFileSync(p, "utf8") : null;
};
const htmlInfo = routes.map(({ route }) => {
  const html = htmlOf(route);
  if (!html) return { route, html: null };
  const preloadFonts = [...html.matchAll(/<link[^>]*rel="preload"[^>]*as="font"[^>]*>/g)].map((m) => /href="([^"]+)"/.exec(m[0])[1]);
  const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  const css = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  return { route, htmlSize: sizes(Buffer.from(html)), preloadFonts, scripts, css };
});

// ---------- 4. 글꼴 ----------
// woff2에서 cmap(글자 → 그림) 수를 센다. 쓰지 않는 글자 범위가 얼마나 되는지 보려는 것.
const TAGS = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca", "prep", "CFF ", "VORG", "EBDT", "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea", "vmtx", "BASE", "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH", "CBDT", "CBLC", "COLR", "CPAL", "SVG ", "sbix", "acnt", "avar", "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar", "gvar", "hsty", "just", "lcar", "mort", "morx", "opbd", "prop", "trak", "Zapf", "Silf", "Glat", "Gloc", "Feat", "Sill"];
function woff2Info(buf) {
  try {
    if (buf.toString("latin1", 0, 4) !== "wOF2") return null;
    const numTables = buf.readUInt16BE(12);
    const compLen = buf.readUInt32BE(20);
    let p = 48;
    const base128 = () => {
      let v = 0;
      for (let i = 0; i < 5; i++) {
        const b = buf[p++];
        v = v * 128 + (b & 0x7f);
        if (!(b & 0x80)) return v;
      }
      throw new Error("bad base128");
    };
    const dir = [];
    for (let i = 0; i < numTables; i++) {
      const flags = buf[p++];
      let tag = TAGS[flags & 0x3f];
      if ((flags & 0x3f) === 63) {
        tag = buf.toString("latin1", p, p + 4);
        p += 4;
      }
      const ver = flags >> 6;
      const orig = base128();
      const transformed = tag === "glyf" || tag === "loca" ? ver !== 3 : ver !== 0;
      const len = transformed ? base128() : orig;
      dir.push({ tag, len });
    }
    const data = brotliDecompressSync(buf.subarray(p, p + compLen));
    let off = 0;
    const at = {};
    for (const t of dir) {
      at[t.tag] = off;
      off += t.len;
    }
    const numGlyphs = at.maxp !== undefined ? data.readUInt16BE(at.maxp + 4) : null;
    let codepoints = 0;
    let hangul = 0;
    const c = at.cmap;
    if (c !== undefined) {
      const n = data.readUInt16BE(c + 2);
      const recs = Array.from({ length: n }, (_, i) => ({
        pid: data.readUInt16BE(c + 4 + i * 8),
        eid: data.readUInt16BE(c + 6 + i * 8),
        off: data.readUInt32BE(c + 8 + i * 8),
      }));
      const pick = recs.find((r) => data.readUInt16BE(c + r.off) === 12) ?? recs.find((r) => data.readUInt16BE(c + r.off) === 4);
      const ranges = [];
      if (pick) {
        const s = c + pick.off;
        const fmt = data.readUInt16BE(s);
        if (fmt === 12) {
          const groups = data.readUInt32BE(s + 12);
          for (let i = 0; i < groups; i++) ranges.push([data.readUInt32BE(s + 16 + i * 12), data.readUInt32BE(s + 20 + i * 12)]);
        } else {
          const seg = data.readUInt16BE(s + 6) / 2;
          for (let i = 0; i < seg; i++) {
            const end = data.readUInt16BE(s + 14 + i * 2);
            const start = data.readUInt16BE(s + 16 + seg * 2 + i * 2);
            if (start !== 0xffff) ranges.push([start, end]);
          }
        }
      }
      for (const [a, b] of ranges) {
        codepoints += b - a + 1;
        hangul += Math.max(0, Math.min(b, 0xd7a3) - Math.max(a, 0xac00) + 1);
      }
    }
    return { numGlyphs, codepoints, hangul };
  } catch (e) {
    return { error: String(e.message ?? e) };
  }
}
// 원본(node_modules) 파일을 크기로 찾아 이름을 붙인다
const fontSources = [
  ...walk(join(ROOT, "node_modules", "galmuri", "dist")),
  ...walk(join(ROOT, "node_modules", "pretendard", "dist", "web", "static", "woff2-subset")),
  ...walk(join(ROOT, "node_modules", "pretendard", "dist", "web", "static", "woff2")),
].filter((f) => f.endsWith(".woff2"));
const bySize = new Map(fontSources.map((f) => [statSync(f).size, relative(ROOT, f)]));
const homePreload = new Set(htmlInfo.find((h) => h.route === "/")?.preloadFonts ?? []);
const fonts = walk(join(NEXT, "static", "media"))
  .filter((f) => /\.(woff2?|ttf|otf)$/.test(f))
  .map((abs) => {
    const buf = readFileSync(abs);
    const url = `/_next/static/media/${abs.split("/").pop()}`;
    return { file: abs.split("/").pop(), source: bySize.get(buf.length) ?? "?", raw: buf.length, preloadOnHome: homePreload.has(url), ...woff2Info(buf) };
  })
  .sort((a, b) => b.raw - a.raw);

// 화면에 실제로 쓰는 한글 음절 수(내용 JSON + 화면 코드 문자열). 글꼴을 이 글자로 줄이면 얼마나 줄지 가늠한다.
const textFiles = [
  ...walk(join(ROOT, "content")),
  ...walk(join(ROOT, "components")),
  ...walk(join(ROOT, "app")),
  ...walk(join(ROOT, "lib")),
].filter((f) => /\.(json|tsx?|css)$/.test(f));
const used = new Set();
for (const f of textFiles) for (const ch of readFileSync(f, "utf8")) if (ch >= "가" && ch <= "힣") used.add(ch);

// ---------- 5. public/ ----------
const homeHtml = htmlOf("/") ?? "";
const publicFiles = walk(join(ROOT, "public"))
  .map((abs) => {
    const url = "/" + relative(join(ROOT, "public"), abs);
    const raw = statSync(abs).size;
    // 첫 화면에 같이 불리는지: <link preload/stylesheet>, <script src>, <img src>에 나오면 "예". <a href>(누를 때만)는 아니오.
    const fetched = new RegExp(`(<link[^>]*href="${url}"|<script[^>]*src="${url}"|<img[^>]*src="${url}")`).test(homeHtml);
    const linked = homeHtml.includes(`href="${url}"`);
    return { file: url, raw, onFirstScreen: fetched, onlyLink: !fetched && linked };
  })
  .sort((a, b) => b.raw - a.raw);

// ---------- 6. 합계 ----------
const home = htmlInfo.find((h) => h.route === "/");
const homeRoute = routes.find((r) => r.route === "/");
const fontPreloadBytes = fonts.filter((f) => f.preloadOnHome).reduce((a, f) => a + f.raw, 0);
const lazyGame = chunks.filter((c) => c.loading.startsWith("지연"));
const lazyGameGzip = lazyGame.reduce((a, c) => a + c.gzip, 0);
const totals = {
  homeHtmlGzip: home?.htmlSize?.gzip ?? 0,
  homeCssGzip: homeRoute?.cssGzip ?? 0,
  homeFirstLoadJsGzip: homeRoute?.firstLoadJsGzip ?? 0,
  homePreloadFonts: fontPreloadBytes,
  firstScreenTotal: (home?.htmlSize?.gzip ?? 0) + (homeRoute?.cssGzip ?? 0) + (homeRoute?.firstLoadJsGzip ?? 0) + fontPreloadBytes,
  lazyGameGzip,
  lazyGameRaw: lazyGame.reduce((a, c) => a + c.raw, 0),
};
totals.untilGameReady = totals.firstScreenTotal + lazyGameGzip;

const result = { measuredAt: new Date().toISOString(), buildTable, routes, chunks, phaser, fonts, usedHangul: used.size, publicFiles, totals };
if (asJson) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

// ---------- 출력 ----------
const table = (head, rows) => {
  console.log(`| ${head.join(" | ")} |`);
  console.log(`| ${head.map(() => "---").join(" | ")} |`);
  for (const r of rows) console.log(`| ${r.join(" | ")} |`);
  console.log("");
};
console.log(`# 번들 측정 (${result.measuredAt})\n`);
if (buildTable) console.log("## next build 출력\n\n```\n" + buildTable + "\n```\n");
console.log("## 1. 라우트별 First Load JS (계산, gzip)\n");
table(
  ["라우트", "First Load JS gzip", "raw", "CSS gzip"],
  routes.map((r) => [r.route, kb(r.firstLoadJsGzip), kb(r.firstLoadJsRaw), kb(r.cssGzip)]),
);
console.log("## 2. JS 청크 (큰 순)\n");
table(
  ["파일", "raw", "gzip", "br", "불리는 때", "Phaser"],
  chunks.map((c) => [c.file, kb(c.raw), kb(c.gzip), kb(c.br), c.loading, c.phaser ? "예" : ""]),
);
console.log("## 3. Phaser 청크\n");
if (phaser) {
  console.log(`- 파일: ${phaser.file} — raw ${kb(phaser.raw)}, gzip ${kb(phaser.gzip)}, br ${kb(phaser.br)}`);
  console.log(`- 불리는 때: ${phaser.loading}`);
  console.log(`- 첫 화면 HTML에 script로 들어 있음: ${home?.scripts.some((s) => s.includes(phaser.file)) ? "예(문제)" : "아니오"}\n`);
} else console.log("- Phaser 청크를 찾지 못했다(제거됐거나 이름표가 바뀜)\n");
console.log("## 4. 글꼴\n");
table(
  ["파일", "원본", "크기", "/ 에서 preload", "글리프", "cmap 글자", "그중 한글 음절"],
  fonts.map((f) => [f.file, f.source, kb(f.raw), f.preloadOnHome ? "예" : "아니오", f.numGlyphs ?? "-", f.codepoints ?? "-", f.hangul ?? "-"]),
);
console.log(`- 화면·내용에서 실제로 쓰는 한글 음절: ${used.size}자 (content/, components/, app/, lib/ 문자열 기준)\n`);
console.log("## 5. public/ 파일\n");
table(
  ["파일", "크기", "/ 첫 화면에 같이 불림", "비고"],
  publicFiles.map((p) => [p.file, kb(p.raw), p.onFirstScreen ? "예" : "아니오", p.onlyLink ? "링크(누를 때만)" : ""]),
);
console.log("## 6. 합계 (/)\n");
table(
  ["항목", "크기"],
  [
    ["HTML (gzip)", kb(totals.homeHtmlGzip)],
    ["CSS (gzip)", kb(totals.homeCssGzip)],
    ["First Load JS (gzip)", kb(totals.homeFirstLoadJsGzip)],
    ["preload 글꼴", kb(totals.homePreloadFonts)],
    ["**첫 화면 합계**", `**${kb(totals.firstScreenTotal)}**`],
    ["게임용 지연 청크 (gzip)", `${kb(totals.lazyGameGzip)} (raw ${kb(totals.lazyGameRaw)} — 파싱·실행 비용은 raw에 비례)`],
    ["**게임 준비까지 합계**", `**${kb(totals.untilGameReady)}**`],
  ],
);
