# 기술 스택

작성: 기획 담당(추천안), 확정: 희수. 정해지지 않은 칸은 추천안과 이유를 적고 `docs/decisions.md`에 결정을 남긴다.

- 언어: (예) TypeScript
- 프레임워크: (예) Next.js
- DB: (예) 없음 / MongoDB / PostgreSQL — 운영 DB 접속 정보는 저장소에 넣지 않는다
- 테스트: (예) Vitest. 화면 흐름은 필요할 때만 Playwright(승인 후 추가)
- 패키지 매니저: npm (`package-lock.json` 커밋)
- 배포: (예) Vercel. `main` merge 때 배포
- 명령: `npm run lint`, `npm test`, `npm run build`는 반드시 있어야 한다(CI가 쓴다)

## 유료 서비스
- (쓰는 것과 월 비용. 새로 가입하는 것은 희수 승인)

## 보안 원칙
- 비밀 값은 환경 변수로만. `.env.example`에 이름만 적는다.
- 운영 DB에 테스트가 연결되지 않게 한다(`.claude/rules/team.md` "DB 테스트").
