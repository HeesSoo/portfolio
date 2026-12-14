"use client";
// 대화상자 공통(D11, REQ-21): role=dialog·aria-modal·aria-labelledby, 첫 포커스 닫기 버튼,
// Tab·Shift+Tab 가두기, ESC 닫기, 닫으면 게임으로 포커스 복원.
import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** 화면에 보이는(조상까지 display:none·visibility:hidden이 아닌) 포커스 가능한 요소 */
export function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    if (el.hasAttribute("disabled") || el.getAttribute("tabindex") === "-1") return false;
    for (let n: HTMLElement | null = el; n && n !== root.parentElement; n = n.parentElement) {
      if (n.hidden) return false;
      const s = getComputedStyle(n);
      if (s.display === "none" || s.visibility === "hidden" || (s.display === "contents" && n === el)) return false;
    }
    return true;
  });
}

export type DialogProps = {
  kind: string;
  titleId: string;
  /** 머리 줄(잉크 바탕) 글자 */
  head: ReactNode;
  /** 머리 줄 글자가 제목이면 true(큰 지도·도움말) */
  headIsTitle?: boolean;
  onClose: () => void;
  returnFocus?: () => void;
  className?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function Dialog({ kind, titleId, head, headIsTitle, onClose, returnFocus, className, children, footer }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const returnRef = useRef(returnFocus);
  returnRef.current = returnFocus;

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      const root = ref.current;
      if (!root) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusableIn(root);
      e.preventDefault();
      if (list.length === 0) {
        closeRef.current?.focus();
        return;
      }
      const i = list.indexOf(document.activeElement as HTMLElement);
      let next: number;
      if (i === -1) next = e.shiftKey ? list.length - 1 : 0;
      else next = (i + (e.shiftKey ? -1 : 1) + list.length) % list.length;
      list[next].focus();
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      returnRef.current?.();
    };
  }, []);

  return (
    <div className="dlg-layer" data-dialog-kind={kind}>
      <div className="dlg-scrim" aria-hidden="true" onClick={() => onCloseRef.current()} />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className={`dlg ${className ?? ""}`}>
        <div className="dlg-head">
          <div className="dlg-head-text" id={headIsTitle ? titleId : undefined}>
            {head}
          </div>
          <button ref={closeRef} type="button" className="dlg-close" aria-label="닫기" onClick={() => onCloseRef.current()}>
            <CloseIcon />
          </button>
        </div>
        {children}
        {footer ? <div className="dlg-foot">{footer}</div> : null}
      </div>
    </div>
  );
}
