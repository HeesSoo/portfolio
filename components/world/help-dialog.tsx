"use client";
// S-06 도움말(?): 조작법.
import { Dialog } from "./dialog";

const ROWS: { keys: string[]; what: string }[] = [
  { keys: ["←↑↓→", "WASD"], what: "걷기 (방향키 또는 WASD)" },
  { keys: ["E", "Enter", "Space"], what: "말풍선이 뜬 대상 살펴보기" },
  { keys: ["M"], what: "큰 지도 열고 닫기" },
  { keys: ["?"], what: "이 도움말 열기" },
  { keys: ["ESC"], what: "열린 창 닫기" },
  { keys: ["조이스틱", "보기"], what: "휴대폰: 왼쪽 아래 조이스틱으로 걷고, 오른쪽 아래 보기 버튼으로 살펴봐요" },
];

export function HelpDialog({ onClose, returnFocus }: { onClose: () => void; returnFocus: () => void }) {
  return (
    <Dialog
      kind="help"
      titleId="help-title"
      head="도움말 · 조작법"
      headIsTitle
      onClose={onClose}
      returnFocus={returnFocus}
      className="dlg--help"
      footer={
        <>
          <span className="dlg-hint">글로 읽고 싶으면 위쪽의 텍스트 버전을 눌러요.</span>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            닫기
          </button>
        </>
      }
    >
      <div className="dlg-body dlg-body--single">
        <dl className="help-list">
          {ROWS.map((r) => (
            <div key={r.what} className="help-row">
              <dt className="help-keys">
                {r.keys.map((k, i) => (
                  <span key={k}>
                    {i > 0 ? " " : null}
                    <kbd className="keycap">{k}</kbd>
                  </span>
                ))}
              </dt>
              <dd className="help-what">{r.what}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Dialog>
  );
}
