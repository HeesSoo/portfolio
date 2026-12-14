// 글꼴 서브셋(app/fonts/*.subset.woff2)에 화면에 나올 글자가 빠지지 않았는지(경량화, tests/perf/baseline.md G1·G2).
// woff2를 직접 풀어(brotli) cmap 표를 읽는다. fonttools 없이 돈다.
// 실패하면: 내용이나 화면 문구에 새 글자가 들어온 것이다 → `node scripts/subset-fonts.mjs`로 서브셋을 다시 만든다.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { FONTS, collectChars } from "../../scripts/subset-fonts.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

function readBase128(buf: Buffer, pos: { i: number }) {
  let v = 0;
  for (let k = 0; k < 5; k++) {
    const b = buf[pos.i++];
    v = v * 128 + (b & 0x7f);
    if (!(b & 0x80)) return v;
  }
  throw new Error("UIntBase128 too long");
}

/** woff2 → cmap 표(Buffer) */
function woff2Cmap(file: string): Buffer {
  const buf = readFileSync(file);
  expect(buf.toString("latin1", 0, 4)).toBe("wOF2");
  const numTables = buf.readUInt16BE(12);
  const compressedSize = buf.readUInt32BE(20);
  const pos = { i: 48 };
  const tables: { tag: string; offset: number; length: number }[] = [];
  let offset = 0;
  for (let t = 0; t < numTables; t++) {
    const flags = buf[pos.i++];
    const index = flags & 0x3f;
    let tag = "";
    if (index === 63) {
      tag = buf.toString("latin1", pos.i, pos.i + 4);
      pos.i += 4;
    } else tag = String(index); // 0 = cmap, 10 = glyf, 11 = loca
    const version = flags >> 6;
    const origLength = readBase128(buf, pos);
    const transformed = index === 10 || index === 11 ? version !== 3 : version !== 0;
    const length = transformed ? readBase128(buf, pos) : origLength;
    tables.push({ tag, offset, length });
    offset += length;
  }
  const data = brotliDecompressSync(buf.subarray(pos.i, pos.i + compressedSize));
  const cmap = tables.find((t) => t.tag === "0");
  if (!cmap) throw new Error(`${file}: cmap 없음`);
  return data.subarray(cmap.offset, cmap.offset + cmap.length);
}

/** cmap(포맷 12 또는 4) → 글리프가 있는 코드포인트 */
function cmapCodepoints(cmap: Buffer): Set<number> {
  const n = cmap.readUInt16BE(2);
  const subs: { pid: number; eid: number; off: number }[] = [];
  for (let k = 0; k < n; k++) subs.push({ pid: cmap.readUInt16BE(4 + k * 8), eid: cmap.readUInt16BE(6 + k * 8), off: cmap.readUInt32BE(8 + k * 8) });
  const out = new Set<number>();
  const f12 = subs.find((s) => cmap.readUInt16BE(s.off) === 12);
  if (f12) {
    const groups = cmap.readUInt32BE(f12.off + 12);
    for (let g = 0; g < groups; g++) {
      const base = f12.off + 16 + g * 12;
      const start = cmap.readUInt32BE(base);
      const end = cmap.readUInt32BE(base + 4);
      const glyph = cmap.readUInt32BE(base + 8);
      for (let c = start; c <= end; c++) if (glyph + (c - start) !== 0) out.add(c);
    }
    return out;
  }
  const f4 = subs.find((s) => cmap.readUInt16BE(s.off) === 4);
  if (!f4) throw new Error("cmap 포맷 4·12 없음");
  const o = f4.off;
  const segs = cmap.readUInt16BE(o + 6) / 2;
  const endAt = o + 14;
  const startAt = endAt + segs * 2 + 2;
  const deltaAt = startAt + segs * 2;
  const rangeAt = deltaAt + segs * 2;
  for (let s = 0; s < segs; s++) {
    const end = cmap.readUInt16BE(endAt + s * 2);
    const start = cmap.readUInt16BE(startAt + s * 2);
    const delta = cmap.readInt16BE(deltaAt + s * 2);
    const range = cmap.readUInt16BE(rangeAt + s * 2);
    for (let c = start; c <= end && c !== 0xffff; c++) {
      let glyph: number;
      if (range === 0) glyph = (c + delta) & 0xffff;
      else {
        const g = cmap.readUInt16BE(rangeAt + s * 2 + range + (c - start) * 2);
        glyph = g === 0 ? 0 : (g + delta) & 0xffff;
      }
      if (glyph !== 0) out.add(c);
    }
  }
  return out;
}

/** content/*.json의 모든 문자열 값에 든 글자(제어 문자 제외) */
function contentChars(): string[] {
  const set = new Set<string>();
  const add = (v: unknown): void => {
    if (typeof v === "string") for (const ch of v) (ch.codePointAt(0) ?? 0) >= 0x20 && set.add(ch);
    else if (Array.isArray(v)) v.forEach(add);
    else if (v && typeof v === "object") Object.values(v).forEach(add);
  };
  for (const f of readdirSync(join(ROOT, "content"))) if (f.endsWith(".json")) add(JSON.parse(readFileSync(join(ROOT, "content", f), "utf8")));
  return [...set];
}

const fonts = (FONTS as { src: string; out: string }[]).map((f) => ({
  ...f,
  subset: cmapCodepoints(woff2Cmap(join(ROOT, f.out))),
  original: cmapCodepoints(woff2Cmap(join(ROOT, f.src))),
}));

const show = (chars: string[]) => chars.map((c) => `${c}(U+${(c.codePointAt(0) ?? 0).toString(16).toUpperCase()})`).join(" ");

describe("글꼴 서브셋", () => {
  it("cmap을 제대로 읽는다(원본 Galmuri11에 한글 음절 11,172자, 서브셋은 그보다 훨씬 적다)", () => {
    const galmuri = fonts[0];
    let hangul = 0;
    for (let c = 0xac00; c <= 0xd7a3; c++) if (galmuri.original.has(c)) hangul++;
    expect(hangul).toBe(11172);
    expect(galmuri.subset.size).toBeLessThan(1000);
    expect(galmuri.subset.has("A".codePointAt(0)!)).toBe(true);
  });

  it.each(fonts.map((f) => [f.out, f] as const))("content/*.json의 모든 글자가 %s에 있다(원본 글꼴에 있는 글자는 빠짐없이)", (_name, f) => {
    const chars = contentChars();
    expect(chars.length).toBeGreaterThan(300);
    const missing = chars.filter((c) => f.original.has(c.codePointAt(0)!) && !f.subset.has(c.codePointAt(0)!));
    expect(missing, `서브셋에 빠진 글자: ${show(missing)} → node scripts/subset-fonts.mjs`).toEqual([]);
    // 한글 음절은 원본에 다 있으므로 서브셋에도 다 있어야 한다
    const hangulMissing = chars.filter((c) => /[가-힣]/.test(c) && !f.subset.has(c.codePointAt(0)!));
    expect(hangulMissing).toEqual([]);
  });

  it.each(fonts.map((f) => [f.out, f] as const))("화면 소스 문구(components·app·game·lib)와 ASCII도 %s에 있다", (_name, f) => {
    const chars = collectChars(ROOT) as string[];
    const missing = chars.filter((c) => f.original.has(c.codePointAt(0)!) && !f.subset.has(c.codePointAt(0)!));
    expect(missing, `서브셋에 빠진 글자: ${show(missing)} → node scripts/subset-fonts.mjs`).toEqual([]);
    for (let c = 0x21; c <= 0x7e; c++) if (f.original.has(c)) expect(f.subset.has(c)).toBe(true);
  });
});
