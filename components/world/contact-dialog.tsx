"use client";
// S-04 Contact(D8): 이메일 한 줄, 주소 복사(aria-live 알림), 메일 쓰기. 전화·블로그·LinkedIn·GitHub 없음.
import { useEffect, useRef, useState } from "react";
import { Dialog } from "./dialog";
import { DocIcon, DownloadIcon, MailIcon } from "./icons";
import { copyText } from "@/lib/clipboard";

export const COPY_DONE = "이메일 주소를 복사했어요.";
export const COPY_FAIL = "복사하지 못했어요. 주소를 직접 선택해 주세요.";

type Props = { email: string; place: string; onClose: () => void; returnFocus: () => void; copy?: (text: string) => Promise<boolean> };

export function ContactDialog({ email, place, onClose, returnFocus, copy = copyText }: Props) {
  const [state, setState] = useState<"idle" | "done" | "fail">("idle");
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  const onCopy = async () => {
    const ok = await copy(email);
    setState(ok ? "done" : "fail");
    setMessage(ok ? COPY_DONE : COPY_FAIL);
    clearTimeout(timer.current);
    // 복사됨 표시는 2초 뒤 기본으로(알림 글자는 남겨 둔다)
    if (ok) timer.current = setTimeout(() => setState((s) => (s === "done" ? "idle" : s)), 2000);
  };

  return (
    <Dialog
      kind="contact"
      titleId="contact-title"
      head={<>{place} · Contact</>}
      onClose={onClose}
      returnFocus={returnFocus}
      className="dlg--contact"
      footer={
        <>
          <span />
          <div className="dlg-foot-links">
            <a className="btn btn--secondary" href="/resume">
              <DocIcon />
              텍스트 버전
            </a>
            <a className="btn btn--primary" href="/resume.pdf" download>
              <DownloadIcon />
              PDF 다운로드
            </a>
          </div>
        </>
      }
    >
      <div className="dlg-body dlg-body--single">
        <div className="contact-intro">
          <h2 id="contact-title" className="dlg-title">
            Contact
          </h2>
          <p>끝까지 둘러봐 주셔서 고마워요. 아래 이메일로 연락해 주세요.</p>
        </div>
        <div className="email-row">
          <MailIcon />
          <div className="email-text">
            <span className="caption">이메일</span>
            <span className="email-address">{email}</span>
          </div>
          <div className="email-actions">
            <button type="button" className={state === "done" ? "btn btn--done copy-btn" : "btn btn--sky copy-btn"} onClick={onCopy}>
              {state === "done" ? "복사됨 ✓" : "주소 복사"}
            </button>
            <a className="btn btn--secondary" href={`mailto:${email}`}>
              메일 쓰기
            </a>
          </div>
        </div>
        <div className="copy-status" role="status" aria-live="polite">
          {message}
        </div>
      </div>
    </Dialog>
  );
}
