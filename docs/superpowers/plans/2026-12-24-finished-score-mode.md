# 점수 모드 완성판(4단계) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 점수 모드를 기능과 디자인까지 완성한다. 14일 모드는 가족 시험 뒤에 정하므로 만들지 않는다.

**Architecture:** 난이도, 여유 모드, 장비는 `createScoreRules(options)`가 하나의 `ShiftRules`로 합친다. 그림은 `src/art`의 함수가 Canvas 2D에 색종이처럼 그리고, 영업 장면은 그것을 텍스처로 한 번만 만들어 매 프레임 놓기만 한다. 메뉴 화면과 결과 이미지, 아이콘도 같은 함수를 쓴다. 소리는 Web Audio로 합성한다. 오프라인은 빌드 때 파일 목록을 넣은 서비스 워커가 맡는다.

**Tech Stack:** TypeScript strict, Phaser 3.90, Vite, Vitest. 새 패키지와 외부 그림·소리·글꼴은 넣지 않는다.

**Spec:** `GAME_SPEC.md` 5장(하드 난이도, 두 모드 공통), 6장, 7장, 8장, 9장 4단계의 "기능"과 "디자인".

## Global Constraints

- `src/core`는 순수 함수만. 수치는 `src/config/balance.ts`에만 두고 바꾸면 명세 4장도 고친다.
- 조작은 누르기만. 누르는 영역은 폭 360px에서 48px 이상. 움직이는 동안에도 누를 수 있다.
- 굽기 상태는 색으로만 알린다. 김과 타이머 숫자 금지. 소리와 진동만으로 알리는 정보도 없다.
- 결과 이미지에 단골의 이름, 얼굴, 한마디를 넣지 않는다. `innerHTML` 금지.
- `?trial` 비교 화면은 시험이 남아 있어 그대로 둔다.
- 5173 서버를 끄지 않는다. main에 합치지 않고 push하지 않는다.

## Review Focus

1. 두 창에서 같은 장비를 사거나 온기가 모자람: 한 번만 사지고 지갑이 음수가 되지 않는다. (Task 1)
2. 2단계에서 이미 600점을 넘긴 기록: 하드가 바로 열려 있다. (Task 1)
3. 하드의 좁은 손님 자리와 낮은 틀(360×560): 48px 이상이고 주문이 읽힌다. (Task 3)
4. 소리를 못 쓰거나 첫 터치 전, 앱이 숨었을 때: 오류 없이 조용하다. (Task 5)
5. 새 버전 배포: 하던 판은 끊기지 않고 다음에 열 때 새 버전이 된다. (Task 6)

## 문서에 없어 정한 것

- 하드는 시작 화면의 둘째 단추다. 여유 모드는 설정에서 켜고 하드에는 적용되지 않는다.
- 추억 카드는 수첩 안에서 본다. 판이 끝날 때 센 수를 더하고, 덤으로 준 딱 좋은 것도 센다.
- 모락이는 안내 줄 왼쪽에 서서 판의 일에 표정으로 반응한다.
- "튜토리얼 다시 보기"는 설정으로 옮긴다. 정지 화면에서도 소리를 켜고 끈다.
- 휴대폰의 "동작 줄이기"를 켰으면 날아가는 움직임을 뺀다.

## Tasks

- [x] **Task 1 규칙과 저장:** `core/modes/score.ts` `createScoreRules`, `shiftActions.ts` `perfects`, `storage/save.ts` `applyRun(save, run, record)`, `buyUpgrade`, `isHardUnlocked`, `changeSettings`. 테스트 먼저.
- [x] **Task 2 수치:** 장비 가격과 14일 목표. 계산 방법을 명세에 적는다.
- [x] **Task 3 그림과 영업 화면:** `art/*`, `scenes/layer.ts`, `drawSell.ts`, `SellScene.ts`, `sellHud.ts`. 하드 배치 테스트 추가.
- [x] **Task 4 메뉴:** 시작, 가게, 설정, 추억 카드, 종료, 결과 이미지.
- [x] **Task 5 소리와 진동:** `audio/*`.
- [x] **Task 6 아이콘과 오프라인:** `public/icons`, `vite.config.js`의 서비스 워커.
- [x] **Task 7 확인과 명세 정리**
