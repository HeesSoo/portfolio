// npm run pdf — content/resume.json에서 A4 PDF(public/resume.pdf)를 만든다.
// 브라우저 없이 pdfkit으로 그린다(클라우드 컨테이너에 Chromium이 없어서. docs/HANDOFF.md).
// 글은 모두 resume.json에서 읽는다(REQ-16). 전화번호는 JSON에 없고 여기서도 넣지 않는다(REQ-20).
// 한글 글꼴: npm `pretendard`의 OTF를 넣는다(embed). 화면의 /resume 인쇄 CSS와 같은 순서(D14).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public/resume.pdf");
const resume = JSON.parse(fs.readFileSync(path.join(ROOT, "content/resume.json"), "utf8"));
const FONT_DIR = path.join(ROOT, "node_modules/pretendard/dist/public/static");

const MM = 72 / 25.4;
const MARGIN = 16 * MM; // @page margin 16mm
const COLOR = { ink: "#1E2235", muted: "#5C6070", sky: "#2F6BC7", sunset: "#F08A3C", cream: "#FFF6E5", line: "#1E2235" };

const doc = new PDFDocument({
  size: "A4",
  margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
  info: { Title: `${resume.profile.name} · ${resume.profile.role}`, Author: resume.profile.name },
  pdfVersion: "1.7",
  autoFirstPage: true,
  bufferPages: true,
});
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const out = fs.createWriteStream(OUT);
doc.pipe(out);
doc.registerFont("R", path.join(FONT_DIR, "Pretendard-Regular.otf"));
doc.registerFont("M", path.join(FONT_DIR, "Pretendard-Medium.otf"));
doc.registerFont("B", path.join(FONT_DIR, "Pretendard-Bold.otf"));

const W = doc.page.width - MARGIN * 2;
const bottom = () => doc.page.height - MARGIN;
const x0 = MARGIN;

function ensure(h) {
  if (doc.y + h > bottom()) doc.addPage();
}

function heightOf(text, font, size, opts = {}) {
  doc.font(font).fontSize(size);
  return doc.heightOfString(text, { width: opts.width ?? W, lineGap: opts.lineGap ?? 2 });
}

function write(text, { font = "R", size = 10, color = COLOR.ink, width = W, x = x0, lineGap = 2, gap = 0, link, align } = {}) {
  doc.font(font).fontSize(size).fillColor(color);
  doc.text(text, x, doc.y, { width, lineGap, link, underline: !!link, align });
  if (gap) doc.y += gap;
}

function sectionTitle(title, nextBlockHeight = 0) {
  ensure(30 + nextBlockHeight);
  doc.y += 10;
  write(title, { font: "B", size: 15 });
  const y = doc.y + 2;
  doc.save().lineWidth(2).strokeColor(COLOR.line).moveTo(x0, y).lineTo(x0 + W, y).stroke().restore();
  doc.y = y + 8;
}

function bulletList(items, { size = 10 } = {}) {
  for (const it of items) {
    const h = heightOf(it, "R", size, { width: W - 12 });
    ensure(h);
    const y = doc.y;
    doc.font("R").fontSize(size).fillColor(COLOR.ink).text("•", x0, y, { width: 10 });
    doc.y = y;
    write(it, { size, x: x0 + 12, width: W - 12, gap: 2 });
  }
}

function label(text) {
  write(text, { font: "B", size: 9.5, color: COLOR.muted, gap: 1 });
}

// ---- 프로젝트 한 항목(끊기지 않게: 높이를 먼저 재고 넘치면 다음 쪽) ----
function projectHeight(p) {
  let h = 0;
  h += heightOf(headLine(p), "B", 12) + 4;
  h += heightOf(metaLine(p), "R", 9.5) + 6;
  if (p.summary) h += heightOf(p.summary, "R", 10) + 4;
  h += 14 + p.tasks.reduce((s, t) => s + heightOf(t, "R", 10, { width: W - 12 }) + 2, 0);
  h += heightOf(p.stack.join(", "), "R", 10) + 16;
  if (p.metric) h += 14 + heightOf(`${p.metric.before} → ${p.metric.after}`, "B", 14) + heightOf(p.metric.text, "R", 9.5) + 16;
  for (const hl of p.highlights) h += heightOf(hl.title, "B", 10) + heightOf(hl.body, "R", 10) + 8;
  if (p.highlights.length) h += 14;
  if (p.learned) h += 14 + heightOf(p.learned, "R", 10) + 6;
  if (p.link) h += 16;
  return h + 18;
}

function headLine(p) {
  const name = p.client && !p.title.includes(p.client) ? `${p.client} | ${p.title}` : p.title;
  return p.no ? `${p.no}  ${name}` : name;
}

function metaLine(p) {
  return [p.period, p.company, p.companyRole].filter(Boolean).join(" · ");
}

function project(p) {
  const h = projectHeight(p);
  if (h < bottom() - MARGIN) ensure(h);
  const top = doc.y;
  write(headLine(p), { font: "B", size: 12, gap: 2 });
  write(metaLine(p), { size: 9.5, color: COLOR.muted, gap: 4 });
  if (p.summary) write(p.summary, { size: 10, gap: 4 });
  label("담당 업무");
  bulletList(p.tasks);
  doc.y += 2;
  label("기술 스택");
  write(p.stack.join(", "), { size: 10, gap: 6 });
  if (p.metric) {
    const boxTop = doc.y;
    const textH = heightOf(`${p.metric.before} → ${p.metric.after}`, "B", 14) + heightOf(p.metric.text, "R", 9.5, { width: W - 20 }) + 26;
    doc.save().rect(x0, boxTop, W, textH).fill(COLOR.ink).restore();
    doc.y = boxTop + 6;
    write(`성과 · ${p.metric.label}`, { font: "B", size: 9, color: COLOR.sunset, x: x0 + 10, width: W - 20 });
    write(`${p.metric.before} → ${p.metric.after}`, { font: "B", size: 14, color: COLOR.sunset, x: x0 + 10, width: W - 20 });
    write(p.metric.text, { size: 9.5, color: COLOR.cream, x: x0 + 10, width: W - 20 });
    doc.y = boxTop + textH + 6;
  }
  if (p.highlights.length) {
    label("문제 해결");
    for (const hl of p.highlights) {
      write(hl.title, { font: "B", size: 10 });
      write(hl.body, { size: 10, gap: 6 });
    }
  }
  if (p.learned) {
    label("배운 점");
    write(p.learned, { size: 10, gap: 4 });
  }
  if (p.link) write(p.link.label, { size: 10, color: COLOR.sky, link: p.link.url, gap: 2 });
  const end = doc.y + 6;
  // 왼쪽 세로 선(카드 대신)
  if (doc.page && end > top) doc.save().lineWidth(1.5).strokeColor(COLOR.line).moveTo(x0 - 8, top).lineTo(x0 - 8, Math.min(end, bottom())).stroke().restore();
  doc.y = end + 8;
}

// ---- 문서 ----
const { profile, careers, skills, education, projects } = resume;

write(profile.name, { font: "B", size: 24, gap: 2 });
write(profile.role, { font: "M", size: 12, color: COLOR.muted, gap: 2 });
write(profile.email, { size: 11, color: COLOR.sky, link: `mailto:${profile.email}`, gap: 6 });

sectionTitle("소개");
profile.intro.forEach((para, i) => write(para, { size: i === 0 ? 11 : 10.5, lineGap: 3, gap: 6 }));

sectionTitle("경력");
for (const c of careers) {
  const head = [c.company, c.field ? `${c.title} | ${c.field}` : c.title].join(" · ");
  ensure(heightOf(head, "B", 11) + heightOf(c.summary, "R", 10) + 12);
  const y = doc.y;
  write(c.period, { size: 9.5, color: COLOR.muted, align: "right" });
  doc.y = y;
  write(head, { font: "B", size: 11, width: W - 110 });
  write(c.summary, { size: 10, gap: 8 });
}

const work = projects.filter((p) => p.kind === "work");
const side = projects.filter((p) => p.kind === "side");

sectionTitle("업무 프로젝트", projectHeight(work[0]));
work.forEach(project);

sectionTitle("사이드 프로젝트", projectHeight(side[0]));
side.forEach(project);

sectionTitle("기술 스택");
for (const g of skills) {
  ensure(20);
  const y = doc.y;
  write(g.group, { font: "B", size: 10, width: 80 });
  doc.y = y;
  write(g.items.join(", "), { size: 10, x: x0 + 84, width: W - 84, gap: 4 });
}

sectionTitle("학력");
for (const e of education) {
  const y = doc.y;
  write(e.period, { size: 9.5, color: COLOR.muted, align: "right" });
  doc.y = y;
  write(e.name, { size: 10.5, width: W - 110, gap: 4 });
}

sectionTitle("Contact");
write(profile.email, { size: 11, color: COLOR.sky, link: `mailto:${profile.email}`, gap: 4 });

const pageCount = doc.bufferedPageRange().count;
doc.end();
out.on("finish", () => console.log(`PDF를 만들었어요: ${path.relative(ROOT, OUT)} (${pageCount}쪽)`));
