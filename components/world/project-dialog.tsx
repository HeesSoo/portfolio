"use client";
// S-03 프로젝트 팝업(D6). 값이 없는 칸은 제목째 그리지 않는다(REQ-19).
import { useEffect, useRef, type MouseEvent } from "react";
import { Dialog } from "./dialog";
import { ExternalIcon } from "./icons";
import { projectHeading, projectLabel, type Project } from "@/lib/content";
import { zoneName, type World } from "@/lib/world";

type Props = {
  projects: Project[];
  index: number;
  seen: string[];
  world: World;
  onShow: (index: number) => void;
  onClose: () => void;
  returnFocus: () => void;
};

const numberText = (p: Project, total: number) => (p.no ? `${p.no} / ${total}` : "사이드 프로젝트");
const navName = (p: Project) => [p.no, projectLabel(p)].filter(Boolean).join(" ");
/** 비활성 이전/다음은 마우스로 눌러도 포커스를 가져가지 않는다(포커스 테두리가 보이지 않게) */
const keepFocus = (disabled: boolean) => (e: MouseEvent) => {
  if (disabled) e.preventDefault();
};

export function ProjectDialog({ projects, index, seen, world, onShow, onClose, returnFocus }: Props) {
  const p = projects[index];
  const total = projects.length;
  const prev = index > 0 ? projects[index - 1] : null;
  const next = index < total - 1 ? projects[index + 1] : null;
  const place = p.kind === "side" ? (world.areas?.find((a) => a.zone === p.zone)?.name ?? zoneName(world, p.zone)) : zoneName(world, p.zone);
  const kindText = p.kind === "side" ? "사이드 프로젝트" : "업무 프로젝트";
  const who = [p.company, p.companyRole].filter(Boolean).join(" · ");
  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // 누르던 버튼이 끝(01의 이전, Reviewer의 다음)에서 비활성이 되면 포커스를 반대쪽 버튼으로 옮긴다
  useEffect(() => {
    const active = document.activeElement;
    if (!prev && active === prevRef.current) nextRef.current?.focus();
    else if (!next && active === nextRef.current) prevRef.current?.focus();
  }, [prev, next]);

  return (
    <Dialog
      kind="project"
      titleId="project-title"
      head={
        <>
          <span className="only-desk">
            {place} · {kindText}
          </span>
          <span className="only-touch">
            {numberText(p, total)} · {place}
          </span>
        </>
      }
      onClose={onClose}
      returnFocus={returnFocus}
      className="dlg--wide dlg--project"
      footer={
        <>
          <button
            type="button"
            ref={prevRef}
            className="btn btn--secondary nav-btn"
            aria-label={prev ? `이전 프로젝트: ${navName(prev)}` : "이전 프로젝트"}
            aria-disabled={prev ? undefined : "true"}
            tabIndex={prev ? undefined : -1}
            onMouseDown={keepFocus(!prev)}
            onClick={() => prev && onShow(index - 1)}
          >
            <span aria-hidden="true">←</span>
            <span className="only-desk">{prev ? navName(prev) : "이전"}</span>
            <span className="only-touch">이전</span>
          </button>
          <ol className="dots" aria-hidden="true">
            {projects.map((q, i) => (
              <li key={q.id} className={i === index ? "dot dot--now" : seen.includes(q.id) ? "dot dot--seen" : "dot"} />
            ))}
          </ol>
          <button
            type="button"
            ref={nextRef}
            className="btn btn--primary nav-btn"
            aria-label={next ? `다음 프로젝트: ${navName(next)}` : "다음 프로젝트"}
            aria-disabled={next ? undefined : "true"}
            tabIndex={next ? undefined : -1}
            onMouseDown={keepFocus(!next)}
            onClick={() => next && onShow(index + 1)}
          >
            <span className="only-desk">{next ? navName(next) : "다음"}</span>
            <span className="only-touch">다음</span>
            <span aria-hidden="true">→</span>
          </button>
        </>
      }
    >
      <div className="dlg-body dlg-body--split" key={p.id}>
        <div className="dlg-aside">
          <div className="proj-no only-desk">{numberText(p, total)}</div>
          <div className="proj-meta">
            <span className="meta">{p.period}</span>
            {who ? <span className="proj-who">{who}</span> : null}
          </div>
          <div className="proj-stack">
            <span className="caption">기술 스택</span>
            <ul className="chips">
              {p.stack.map((s) => (
                <li key={s} className="chip">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="dlg-main" tabIndex={0} aria-label="프로젝트 본문">
          <h2 id="project-title" className="dlg-title">
            {projectHeading(p)}
          </h2>
          {p.summary ? <p className="proj-summary">{p.summary}</p> : null}
          {p.tasks.length > 0 ? (
            <section className="dlg-section">
              <h3 className="dlg-h3">담당 업무</h3>
              <ul className="task-list">
                {p.tasks.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>
          ) : null}
          {p.metric ? (
            <div className="metric-card">
              <span className="metric-label">성과 · {p.metric.label}</span>
              <span className="metric-value">
                <span>{p.metric.before}</span> → <span>{p.metric.after}</span>
              </span>
              <p className="metric-text">{p.metric.text}</p>
            </div>
          ) : null}
          {p.highlights.length > 0 ? (
            <section className="dlg-section">
              <h3 className="dlg-h3">문제 해결</h3>
              {p.highlights.map((h) => (
                <div key={h.title} className="highlight">
                  <h4 className="highlight-title">{h.title}</h4>
                  <p>{h.body}</p>
                </div>
              ))}
            </section>
          ) : null}
          {p.learned ? (
            <section className="dlg-section">
              <h3 className="dlg-h3">배운 점</h3>
              <p>{p.learned}</p>
            </section>
          ) : null}
          {p.link ? (
            <a className="btn btn--secondary proj-link" href={p.link.url} target="_blank" rel="noopener noreferrer">
              {p.link.label}
              <ExternalIcon />
            </a>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}
