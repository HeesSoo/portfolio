# 인수 테스트

QA 담당이 기능 이슈마다 `<이슈번호>-<이름>.test.*`로 쓴다. 개발 담당은 고칠 수 없다(훅과 CI가 막는다). 이 폴더를 바꾸는 커밋은 메시지 마지막 문단에 `Acceptance: qa` 트레일러가 있어야 한다.

예 (Vitest):

```ts
import { describe, it, expect } from "vitest";
import { canSell } from "../../lib/stock";

describe("#12 재고", () => {
  it("REQ-03 재고가 0이면 판매할 수 없다", () => {
    expect(canSell({ stock: 0 }, 1)).toBe(false);
  });
});
```

DB가 필요한 테스트는 로컬 테스트 DB에서만 돌고, 기본 `npm test`에서는 건너뛴다(`.claude/rules/team.md` "DB 테스트").
