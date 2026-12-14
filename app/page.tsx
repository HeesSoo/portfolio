// `/` 게임 월드(S-01). 게임은 브라우저에서만 돈다. JS가 꺼져 있으면 noscript 안내(S-08)
import { WorldApp } from "@/components/world/world-app";
import { resume, world } from "@/lib/content";

export default function Home() {
  return (
    <main className="home">
      <WorldApp resume={resume} world={world} />
      <noscript>
        <div className="noscript-screen">
          <div className="error-card">
            <div className="error-title">JavaScript가 꺼져 있어요</div>
            <p>게임 화면은 JavaScript가 있어야 움직여요. 같은 내용을 텍스트 버전과 PDF로 볼 수 있어요.</p>
            <div className="error-actions">
              <a className="btn btn--primary" href="/resume">
                텍스트 버전으로 보기
              </a>
              <a className="btn btn--secondary" href="/resume.pdf" download>
                PDF 다운로드
              </a>
            </div>
          </div>
        </div>
      </noscript>
    </main>
  );
}
