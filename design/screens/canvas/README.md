# 캔버스 보드 소스 사본

디자인 기준은 캔버스 https://claude.ai/artifact/LEQooFAaB7YDVhbDFFtL4Y 이다(`docs/design.md`). 이 폴더는 그 보드들의 소스 사본(버전 `1797223700-4313`)으로, 색·크기·좌표·문구를 그대로 읽어 옮길 때 쓴다.

- 캔버스 런타임(`support.js`, `/_blob/…` 글꼴)이 없어 브라우저로 바로 열면 모양이 깨진다. 값을 읽는 용도.
- `{{ … }}`는 보드 안 스크립트(`renderVals()`)가 채우는 값이다. 맵 타일 알고리즘·전시대 좌표는 `MapOverview.dc.html` 아래 스크립트에 있다.
- 문구의 사실은 `docs/source/career.txt`에서 글자 그대로 옮겼다. 코드는 이 파일이 아니라 `content/resume.json`에서 읽는다(REQ-16).
- 캔버스를 고치면 디자인 담당이 이 사본도 같이 바꾼다.
