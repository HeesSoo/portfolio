// 글꼴 서브셋 만들기(경량화, tests/perf/baseline.md G1·G2).
// 화면에 나올 수 있는 글자만 남긴 woff2를 app/fonts/에 만든다. 내용(content/*.json)이나 화면 문구가 바뀌면 다시 실행한다.
//
//   python3 -m pip install fonttools brotli     # 한 번(pyftsubset)
//   node scripts/subset-fonts.mjs               # app/fonts/*.woff2 다시 만들기
//   node scripts/subset-fonts.mjs --check       # 만들지 않고 글자 수만 출력
//
// 모으는 글자
// - ASCII 출력 가능 문자 전부(0x20~0x7E)와 자주 쓰는 기호(EXTRA)
// - content/*.json의 모든 문자열 값
// - components·app·game·lib 소스의 문자열·템플릿·JSX 글자(TypeScript 파서로 주석은 빼고), app/*.css의 주석 밖 글자
// 원본 글꼴은 npm 패키지(galmuri, pretendard)에 그대로 있다. 번들·preload에는 서브셋만 들어간다(app/layout.tsx).
// tests/unit/font-subset.test.ts가 content의 글자가 서브셋에 모두 있는지 검사한다.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** 원본 → 서브셋 */
export const FONTS = [
  { src: "node_modules/galmuri/dist/Galmuri11.woff2", out: "app/fonts/Galmuri11.subset.woff2" },
  { src: "node_modules/pretendard/dist/web/static/woff2/Pretendard-Regular.woff2", out: "app/fonts/Pretendard-Regular.subset.woff2" },
  { src: "node_modules/pretendard/dist/web/static/woff2/Pretendard-Bold.woff2", out: "app/fonts/Pretendard-Bold.subset.woff2" },
];

/** 소스에 없어도 넣어 두는 기호(따옴표·줄임표·화살표 등, 내용을 고칠 때 흔히 들어오는 것) */
const EXTRA = " ·…‘’“”–—←↑→↓✓×•※「」『』〈〉《》【】℃％～";

const SOURCE_DIRS = ["components", "app", "game", "lib"];

function walk(dir) {
  let out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(full));
    else out.push(full);
  }
  return out;
}

function addText(set, text) {
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp < 0x20 || (cp >= 0x7f && cp < 0xa0)) continue; // 제어 문자
    set.add(ch);
  }
}

function addJsonStrings(set, v) {
  if (typeof v === "string") addText(set, v);
  else if (Array.isArray(v)) v.forEach((x) => addJsonStrings(set, x));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => addJsonStrings(set, x));
}

/** TS/TSX에서 화면에 나올 수 있는 글자(문자열·템플릿 조각·JSX 글자). 주석은 뺀다 */
function addTsStrings(set, file) {
  const text = readFileSync(file, "utf8");
  const kind = file.endsWith(".tsx") || file.endsWith(".jsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, kind);
  const visit = (node) => {
    switch (node.kind) {
      case ts.SyntaxKind.StringLiteral:
      case ts.SyntaxKind.NoSubstitutionTemplateLiteral:
      case ts.SyntaxKind.TemplateHead:
      case ts.SyntaxKind.TemplateMiddle:
      case ts.SyntaxKind.TemplateTail:
      case ts.SyntaxKind.JsxText:
        addText(set, node.text);
        break;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

/** CSS: 주석을 뺀 나머지 글자(content: "…" 등) */
function addCss(set, file) {
  addText(set, readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""));
}

/** 서브셋에 넣을 글자(정렬된 문자열 배열) */
export function collectChars(root = ROOT) {
  const set = new Set();
  for (let cp = 0x20; cp <= 0x7e; cp++) set.add(String.fromCodePoint(cp));
  addText(set, EXTRA);
  for (const f of walk(join(root, "content"))) if (f.endsWith(".json")) addJsonStrings(set, JSON.parse(readFileSync(f, "utf8")));
  for (const d of SOURCE_DIRS) {
    for (const f of walk(join(root, d))) {
      if (/\.(tsx?|jsx?|mjs)$/.test(f)) addTsStrings(set, f);
      else if (f.endsWith(".css")) addCss(set, f);
    }
  }
  return [...set].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
}

function main() {
  const chars = collectChars();
  const hangul = chars.filter((c) => /[가-힣]/.test(c)).length;
  console.log(`글자 ${chars.length}개(한글 음절 ${hangul}개)`);
  if (process.argv.includes("--check")) return;
  const unicodes = chars.map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`).join(",");
  mkdirSync(join(ROOT, "app/fonts"), { recursive: true });
  const listFile = join(ROOT, "app/fonts/.unicodes.tmp");
  writeFileSync(listFile, unicodes);
  try {
    for (const f of FONTS) {
      execFileSync(
        "python3",
        [
          "-m",
          "fontTools.subset",
          join(ROOT, f.src),
          `--unicodes-file=${listFile}`,
          `--output-file=${join(ROOT, f.out)}`,
          "--flavor=woff2",
          // 조판 기능(커닝 등)은 기본값 그대로, 이름 표는 필요한 것만
          "--layout-features+=kern,liga,calt,ccmp,locl,mark,mkmk",
          "--name-IDs=*",
          "--notdef-outline",
        ],
        { stdio: "inherit" },
      );
      console.log(`${relative(ROOT, f.out)} ${(statSync(join(ROOT, f.out)).size / 1000).toFixed(1)} kB (원본 ${(statSync(join(ROOT, f.src)).size / 1000).toFixed(1)} kB)`);
    }
  } finally {
    rmSync(listFile, { force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
