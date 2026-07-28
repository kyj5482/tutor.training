---
name: athlete-register
description: 새 선수를 등록한다. 훈련 국가, 이름, 종목별 PB를 대화로 입력받아 data/athletes/<slug>/profile.md와 첫 시즌 폴더를 생성한다. "선수 등록", "새 선수", "register athlete" 요청 시 사용.
---

# 선수 등록

학생 수영 선수를 시스템에 등록한다. **한 번에 모든 것을 묻지 말고, 하나씩 주고받으며** 진행한다.

## 진행 순서

1. **이름과 훈련 국가**를 묻는다 (미국에서 훈련 중인지, 한국에서 훈련 중인지). 출생 연도도 함께.
2. **주 종목과 PB**를 묻는다. 종목별로 코스(미국: SCY/LCM, 한국: SCM/LCM), 기록, 달성 날짜, 대회명.
   - PB가 없는 종목은 생략해도 된다. 최소 1개는 받는다.
   - 기록 표기가 애매하면 확인한다 (예: "1분 2초 45" → `1:02.45`).
3. **이번 시즌 목표**를 가볍게 묻는다 (예: "100 Free 55초 벽 깨기"). season-plan.md의 시작점이 된다.
4. 입력 내용을 요약해 보여주고 확인받은 뒤 파일을 생성한다.

## 파일 생성

`CLAUDE.md`의 데이터 구조 규약을 따른다. 생성할 것:

1. `data/athletes/<slug>/profile.md` — slug는 이름의 로마자 kebab-case (예: 김서연 → `seoyeon-kim`)

```markdown
---
name: <이름>
slug: <slug>
country: USA | KOR
birth_year: <출생연도>
registered: <오늘 날짜 YYYY-MM-DD>
---

## Personal Bests

| 종목 | 코스 | 기록 | 날짜 | 대회 |
|------|------|------|------|------|
| ... |
```

2. 현재 날짜 기준 시즌 폴더와 뼈대:
   - USA: 시즌은 9/1~8/31, 폴더명 `YYYY-YYYY` (예: 2026-07 → `2025-2026`)
   - KOR: 폴더명 `YYYY`
   - `seasons/<시즌>/season-plan.md` — 목표와 주요 대회를 담은 초안. 대회 일정을 아직 모르면 phase 구조만 잡고 "대회 확정 시 업데이트" 표시.
   - `seasons/<시즌>/weeks/`, `logs/`, `feedback/`, `yearbook/photos/`, `yearbook/records/` 디렉토리 (빈 디렉토리는 `.gitkeep`).

### season-plan.md 초안 형식

```markdown
---
season: 2025-2026
goal: <선수가 말한 시즌 목표>
---

## 주요 대회 (Target Meets)

| Phase | 대회 | 시기 | 상태 |
|-------|------|------|------|
| Winter Age Group | (미정) | 12월 | 대회 확정 시 업데이트 |
| Spring | (미정) | 3-4월 | 대회 확정 시 업데이트 |
| Summer | (미정) | 7-8월 | 대회 확정 시 업데이트 |

## Phase 계획

각 phase는 수영 + Dryland를 병행한다. 세부는 주간 계획(plan-week)에서 구체화.

### 1. 가을 기초기 (9-11월) — 유산소 베이스 + 폼
### 2. Winter Age Group 준비 (11-12월) — 지구력 + 레이스 페이스
### 3. 봄 시즌 (1-4월) — 종목 특화 + Spring 대회
### 4. 여름 정점기 (5-8월) — LCM 전환, Summer 대회 (Elite/Sectional/Future)
```

한국 선수는 phase 명칭을 한국 대회 일정(동계 훈련, 소년체전/전국대회 등)에 맞게 조정해 제안한다.

## 완료 후

등록된 내용을 요약하고, 다음 단계로 `plan-week` 스킬로 이번주 훈련 계획을 세우자고 제안한다.
