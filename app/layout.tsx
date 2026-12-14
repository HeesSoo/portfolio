import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { resume } from "@/lib/content";
import "./globals.css";

// 글꼴은 npm 패키지(galmuri, pretendard)의 woff2를 next/font/local로 내장한다(D2, 외부 CDN 없음).
// 경량화: 화면에 나올 수 있는 글자만 남긴 서브셋(app/fonts/, scripts/subset-fonts.mjs로 만든다)을 쓴다.
// 내용(content/*.json)이나 화면 문구를 바꾸면 `node scripts/subset-fonts.mjs`로 다시 만든다(tests/unit/font-subset.test.ts가 빠진 글자를 잡는다).
const galmuri = localFont({
  src: "./fonts/Galmuri11.subset.woff2",
  variable: "--font-galmuri",
  display: "swap",
  preload: true,
  fallback: ["monospace"],
});

// Pretendard는 400·700 두 굵기만(500은 기술 칩 한 곳뿐이라 400으로 합쳤다)
const pretendard = localFont({
  src: [
    { path: "./fonts/Pretendard-Regular.subset.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Pretendard-Bold.subset.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-pretendard",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "sans-serif"],
});

const title = `${resume.profile.name} · ${resume.profile.role}`;

export const metadata: Metadata = {
  title: { default: title, template: `%s · ${title}` },
  description: `${resume.profile.name} 포트폴리오 월드와 경력기술서`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1E2235",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={`${galmuri.variable} ${pretendard.variable}`}>
      <body>{children}</body>
    </html>
  );
}
