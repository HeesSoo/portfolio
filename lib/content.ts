// 내용 파일 읽기 — 사실은 content/resume.json, 맵은 content/world.json에서만 온다(REQ-16).
import resumeJson from "@/content/resume.json";
import worldJson from "@/content/world.json";
import type { World } from "./world";

export type Highlight = { title: string; body: string };
export type Metric = { label: string; before: string; after: string; text: string };
export type Project = {
  id: string;
  no?: string;
  kind: "work" | "side";
  client?: string;
  title: string;
  period: string;
  company?: string;
  companyRole?: string;
  summary?: string;
  tasks: string[];
  stack: string[];
  highlights: Highlight[];
  metric?: Metric;
  learned?: string;
  link?: { label: string; url: string };
  zone: "dkbmc" | "investi" | "megazone";
};
export type Career = { company: string; title: string; field?: string; period: string; summary: string };
export type Resume = {
  profile: { name: string; role: string; email: string; intro: string[] };
  careers: Career[];
  skills: { group: string; items: string[] }[];
  education: { name: string; period: string }[];
  projects: Project[];
};

export const resume = resumeJson as Resume;
export const world = worldJson as unknown as World;

/** 제목 줄: 원문 머리줄처럼 "{client} | {title}". client가 제목에 이미 있거나 없으면 title만 */
export function projectHeading(p: Project) {
  return p.client && !p.title.includes(p.client) ? `${p.client} | ${p.title}` : p.title;
}

/** 말풍선·버튼 이름: client, 없으면 title(스펙 "맵 배치") */
export function projectLabel(p: Project) {
  return p.client ?? p.title;
}
