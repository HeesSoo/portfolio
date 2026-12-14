"use client";
// S-02 내 정보 팝업(D7). 사실은 모두 resume.json에서.
import { Dialog } from "./dialog";
import { PixelSvg } from "./pixel-svg";
import { NPC } from "@/lib/pixel-art";
import type { Resume } from "@/lib/content";
import type { World } from "@/lib/world";

export function AboutDialog({ resume, world, onClose, returnFocus }: { resume: Resume; world: World; onClose: () => void; returnFocus: () => void }) {
  const { profile, careers, skills, education } = resume;
  const entrance = world.zones[0]?.name;
  const next = world.zones[1]?.name;
  return (
    <Dialog
      kind="about"
      titleId="about-title"
      head={
        <>
          {entrance} · 내 정보
        </>
      }
      onClose={onClose}
      returnFocus={returnFocus}
      className="dlg--wide"
      footer={
        <>
          {next ? <span className="dlg-hint">오른쪽 길을 따라가면 {next}이에요</span> : <span />}
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            닫기
          </button>
        </>
      }
    >
      <div className="dlg-body dlg-body--split">
        <div className="dlg-aside">
          <div className="about-frame">
            <PixelSvg art={NPC} scale={8} />
          </div>
          <h2 id="about-title" className="dlg-title">
            {profile.name}
          </h2>
          <p className="about-role">{profile.role}</p>
        </div>
        <div className="dlg-main" tabIndex={0} aria-label="내 정보 본문">
          <div className="about-intro">
            {profile.intro.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
          <section className="dlg-section">
            <h3 className="dlg-h3">경력</h3>
            <ul className="career-list">
              {careers.map((c) => (
                <li key={c.company} className="career-row">
                  <div className="career-top">
                    <span className="career-name">
                      <b>{c.company}</b> · {c.title}
                      {c.field ? ` | ${c.field}` : null}
                    </span>
                    <span className="meta">{c.period}</span>
                  </div>
                  <p className="career-summary">{c.summary}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="dlg-section">
            <h3 className="dlg-h3">기술 스택</h3>
            {skills.map((g) => (
              <div key={g.group} className="skill-row">
                <span className="skill-group">{g.group}</span>
                <ul className="chips">
                  {g.items.map((it) => (
                    <li key={it} className="chip">
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
          <section className="dlg-section">
            <h3 className="dlg-h3">학력</h3>
            {education.map((e) => (
              <div key={e.name} className="edu-row">
                <span>{e.name}</span>
                <span className="meta">{e.period}</span>
              </div>
            ))}
          </section>
        </div>
      </div>
    </Dialog>
  );
}
