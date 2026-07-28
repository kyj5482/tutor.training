# tutor.training — 학생 수영 선수 셀프 훈련 플랫폼

학생 선수가 팀 훈련 외 개인 훈련을 **스스로 계획하고, 기록하고, 피드백 받는** 습관을 만들기 위한 프로젝트.
코치가 시켜서 하는 훈련이 아니라, 선수 본인이 목표를 향해 주도적으로 성장하는 것이 목표다.

## 구성

1. **클로드 코드 스킬** (`.claude/skills/`) — 대화로 데이터를 만들어가는 도구
   - `athlete-register` — 선수 등록 (훈련 국가, 이름, 종목별 PB)
   - `plan-week` — 이번주 훈련 일정 계획 (PB 기반 목표 초 세팅)
   - `training-log` — 훈련 일지 작성 (잘한 점 / 부족한 점 / 기억나는 랩 타임)
   - `training-feedback` — 수영 코치 전문가 관점의 피드백
2. **웹 서비스** (`web/`) — 위 데이터를 읽어 정적 사이트를 생성하는 빌더 + yearbook. GitHub Pages로 배포.

## 데이터 구조 (핵심 규약)

모든 데이터는 마크다운 + 폴더 구조. 웹 서비스와 스킬 모두 이 구조를 따른다.

```
data/athletes/<slug>/
├── profile.md                      # frontmatter: name, slug, country, birth_year + PB 테이블
└── seasons/<시즌>/
    ├── season-plan.md              # 연간 계획 (Winter Age Group / Spring / Summer 등 phase)
    ├── weeks/<YYYY-Www>.md         # 주간 훈련 계획 (예: 2026-W31.md)
    ├── logs/<YYYY-MM-DD>.md        # 훈련 일지 (하루 1파일)
    ├── feedback/<YYYY-Www>.md      # 코치 피드백 (주 단위)
    └── yearbook/
        ├── photos/                 # 부모가 직접 업로드하는 사진 (jpg/png/svg)
        └── records/*.md            # 대회 기록, 한 해의 순간들 (md)
```

### 시즌 폴더 명명 규칙 (국가별로 다름 — 중요)

- **미국 훈련 선수** (`country: USA`): USA Swimming 시즌은 9/1 ~ 8/31.
  폴더명은 `2025-2026` 형식. 예: 2026년 7월 훈련 → `2025-2026` 시즌.
- **한국 훈련 선수** (`country: KOR`): 연도 단위. 폴더명은 `2026` 형식.

새 시즌 폴더가 필요할 때 이 규칙으로 계산한다. 주 번호는 ISO 8601 (`2026-W31`, 월요일 시작).

### profile.md 형식

```markdown
---
name: 김서연
slug: seoyeon-kim
country: USA          # USA | KOR
birth_year: 2011
registered: 2026-07-28
---

## Personal Bests

| 종목 | 코스 | 기록 | 날짜 | 대회 |
|------|------|------|------|------|
| 100 Free | SCY | 55.20 | 2026-03-14 | Spring JO |
```

- 코스: `SCY`(25yd) / `SCM`(25m) / `LCM`(50m). 미국 선수는 보통 SCY+LCM, 한국 선수는 SCM+LCM.
- 기록 표기: `분:초.백분초` 또는 `초.백분초` (예: `1:02.45`, `55.20`).
- PB 갱신 시 이 테이블 행을 수정하고, 이전 기록은 yearbook `records/`에 남긴다.

### 훈련 강도(pace) 산정 원칙 — PB 기반 목표 초

주간 계획의 모든 메인 세트는 "그냥 4세트"가 아니라 **현재 PB 기준 목표 초**를 함께 적는다.
스킬 `plan-week`에 상세 가이드가 있다. 요약:

| 존 | 목적 | 100m/yd 목표 초 (PB100 기준) |
|----|------|------------------------------|
| EN1 (유산소) | 장거리 체력 | PB + 12~15초 |
| EN2 (역치) | 지구력 향상 | PB + 7~10초 |
| EN3 (VO2max) | 레이스 지구력 | PB + 4~6초 |
| SP (스프린트) | 스피드 | 25/50 구간, PB 페이스 ± 1초 |

## 웹 서비스 (정적 사이트, GitHub Pages 배포)

```bash
cd web && node build.js        # data/ 를 읽어 dist/ 에 정적 HTML 생성
cd dist && python3 -m http.server 3111   # 로컬 미리보기
```

- 빌더는 의존성 없는 순수 Node 스크립트 (`web/build.js`). md frontmatter/테이블을 직접 파싱한다.
- `main` 브랜치 push 시 GitHub Actions(`.github/workflows/deploy.yml`)가 빌드 → GitHub Pages 배포.
  데이터(md/사진)를 수정하고 push만 하면 사이트가 갱신된다.
- 링크는 모두 상대 경로로 생성한다 (Pages가 `/<repo>/` 하위 경로에 서빙되므로 절대 경로 금지).
- Node는 nvm으로 설치됨: `export PATH="$HOME/.nvm/versions/node/v24.18.0/bin:$PATH"`

## 작성 원칙

- 모든 사용자 대면 텍스트는 한국어 (수영 용어는 관례상 영어 병기 허용: Free, IM, EN2 등).
- 스킬은 선수와 **주고받는 대화**로 진행한다. 한 번에 다 묻지 말고, 답을 듣고 다음 질문으로.
- 피드백은 격려 우선 — 셀프 코칭 습관을 만드는 것이 목표이므로 잘한 점을 먼저, 교정은 구체적으로.
