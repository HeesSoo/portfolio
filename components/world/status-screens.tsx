// S-08 로딩·오류 화면(REQ-24). 둘 다 텍스트 버전으로 가는 길을 둔다.
import { DownloadIcon } from "./icons";

export function LoadingScreen() {
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <div className="loading-title">포트폴리오 월드</div>
      <div className="loading-bar" aria-hidden="true">
        <div className="loading-bar-fill" />
      </div>
      <div className="loading-text">불러오는 중…</div>
      <a className="loading-link" href="/resume">
        기다리지 않고 텍스트 버전으로 보기
      </a>
    </div>
  );
}

export function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="error-screen">
      <div className="error-card" role="alert">
        <div className="error-title">게임 화면을 열 수 없어요</div>
        <p>이 브라우저에서는 그래픽(WebGL·캔버스)을 쓸 수 없어요. 같은 내용을 텍스트 버전과 PDF로 볼 수 있어요.</p>
        <div className="error-actions">
          <a className="btn btn--primary" href="/resume">
            텍스트 버전으로 보기
          </a>
          <a className="btn btn--secondary" href="/resume.pdf" download>
            <DownloadIcon />
            PDF 다운로드
          </a>
          <button type="button" className="btn btn--secondary" onClick={onRetry}>
            다시 시도
          </button>
        </div>
      </div>
    </div>
  );
}
