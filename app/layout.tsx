import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { resume } from "@/lib/content";
import "./globals.css";

// 글꼴은 npm 패키지(galmuri, pretendard)의 woff2를 next/font/local로 내장한다(D2, 외부 CDN 없음)
const galmuri = localFont({
  src: "../node_modules/galmuri/dist/Galmuri11.woff2",
  variable: "--font-galmuri",
  display: "swap",
  preload: true,
  fallback: ["monospace"],
});

const pretendard = localFont({
  src: [
    { path: "../node_modules/pretendard/dist/web/static/woff2-subset/Pretendard-Regular.subset.woff2", weight: "400", style: "normal" },
    { path: "../node_modules/pretendard/dist/web/static/woff2-subset/Pretendard-Medium.subset.woff2", weight: "500", style: "normal" },
    { path: "../node_modules/pretendard/dist/web/static/woff2-subset/Pretendard-Bold.subset.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-pretendard",
  display: "swap",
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
