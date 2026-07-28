# tutor.training 🏊

학생 수영 선수가 팀 훈련 외 개인 훈련을 **스스로 계획하고, 기록하고, 피드백 받는** 습관을 만드는 플랫폼.

## 사용법 (선수)

Claude Code에서 대화로 진행한다:

| 하고 싶은 것 | 말하면 되는 것 |
|---|---|
| 선수 등록 | "선수 등록할래" (이름, 훈련 국가, PB) |
| 이번주 계획 | "이번주 훈련 계획 세우자" — PB 기준 목표 초까지 함께 설계 |
| 훈련 일지 | "오늘 훈련 기록할래" — 잘한 것/아쉬운 것/기억나는 초 |
| 주간 피드백 | "이번주 피드백 해줘" — 코치 관점 리뷰 + 다음 주 반영 포인트 |

모든 데이터는 `data/athletes/<이름>/` 아래 마크다운으로 쌓인다. 구조는 `CLAUDE.md` 참고.

## 사용법 (부모)

대회 사진과 기록을 직접 폴더에 넣으면 yearbook에 나타난다:

- 사진: `data/athletes/<선수>/seasons/<시즌>/yearbook/photos/`
- 기록: `.../yearbook/records/<날짜>-<대회>.md` (frontmatter의 `photo:`로 사진 연결)

시즌 폴더명: 미국 훈련 선수는 `2025-2026` (9/1~8/31), 한국 훈련 선수는 `2026`.

## 웹 사이트

`main`에 push하면 GitHub Actions가 자동으로 빌드해 **GitHub Pages**로 배포한다.
저장소 Settings → Pages → Source를 **GitHub Actions**로 한 번만 설정하면 된다.

로컬 미리보기:

```bash
node web/build.js
cd dist && python3 -m http.server 3111   # http://localhost:3111
```
