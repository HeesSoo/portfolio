// S-07 텍스트 버전 /resume: 서버에서 다 그린다(JS 없이 보임). Phaser를 불러오지 않는다(AC-48).
import type { Metadata } from "next";
import { resume, projectHeading, type Project } from "@/lib/content";
import "./resume.css";

export const metadata: Metadata = { title: "텍스트 버전" };

function ProjectCard({ p }: { p: Project }) {
  const who = [p.company, p.companyRole].filter(Boolean).join(" · ");
  return (
    <article className="project-card card">
      <div className="card-head">
        <h3 className="card-title">
          {p.no ? <span className="card-no">{p.no}</span> : null}
          <span>{projectHeading(p)}</span>
        </h3>
        <span className="card-period">{p.period}</span>
      </div>
      {who ? <p className="card-who">{who}</p> : null}
      {p.summary ? <p className="card-summary">{p.summary}</p> : null}
      {p.tasks.length > 0 ? (
        <ul className="card-tasks">
          {p.tasks.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : null}
      <p className="card-stack">
        <b>기술 스택</b> {p.stack.join(", ")}
      </p>
      {p.metric ? (
        <div className="card-metric">
          <span className="card-metric-label">성과 · {p.metric.label}</span>
          <span className="card-metric-value">
            {p.metric.before} → {p.metric.after}
          </span>
          <p>{p.metric.text}</p>
        </div>
      ) : null}
      {p.highlights.length > 0 ? (
        <div className="card-highlights">
          <h4 className="card-h4">문제 해결</h4>
          {p.highlights.map((h) => (
            <div key={h.title} className="card-highlight">
              <h5>{h.title}</h5>
              <p>{h.body}</p>
            </div>
          ))}
        </div>
      ) : null}
      {p.learned ? (
        <div className="card-learned">
          <h4 className="card-h4">배운 점</h4>
          <p>{p.learned}</p>
        </div>
      ) : null}
      {p.link ? (
        <p className="card-link">
          <a href={p.link.url} target="_blank" rel="noopener noreferrer">
            {p.link.label} ↗
          </a>
        </p>
      ) : null}
    </article>
  );
}

export default function ResumePage() {
  const { profile, careers, skills, education, projects } = resume;
  const work = projects.filter((p) => p.kind === "work");
  const side = projects.filter((p) => p.kind === "side");
  return (
    <div className="sheet">
      <div className="ink-bar no-print">
        <span className="ink-bar-title">{profile.name} · 텍스트 버전</span>
        <nav className="ink-bar-links" aria-label="다른 보기">
          <a className="ink-link" href="/">
            게임으로 보기
          </a>
          <a className="ink-link ink-link--pdf" href="/resume.pdf" download>
            PDF 다운로드
          </a>
        </nav>
      </div>
      <main className="resume">
        <header className="resume-head">
          <h1>{profile.name}</h1>
          <p className="resume-sub">
            {profile.role} · <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </p>
        </header>

        <section>
          <h2>소개</h2>
          <div className="intro">
            {profile.intro.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        </section>

        <section>
          <h2>경력</h2>
          <ul className="careers">
            {careers.map((c) => (
              <li key={c.company} className="career">
                <div className="career-line">
                  <span>
                    <b>{c.company}</b> · {c.title}
                    {c.field ? ` | ${c.field}` : null}
                  </span>
                  <span className="muted">{c.period}</span>
                </div>
                <p>{c.summary}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>업무 프로젝트</h2>
          {work.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </section>

        <section>
          <h2>사이드 프로젝트</h2>
          {side.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </section>

        <section>
          <h2>기술 스택</h2>
          <dl className="skills">
            {skills.map((g) => (
              <div key={g.group} className="skill">
                <dt>{g.group}</dt>
                <dd>{g.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2>학력</h2>
          <ul className="edu">
            {education.map((e) => (
              <li key={e.name}>
                <span>{e.name}</span> <span className="muted">{e.period}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Contact</h2>
          <p className="contact-line">
            이메일 <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </p>
        </section>
      </main>
    </div>
  );
}
