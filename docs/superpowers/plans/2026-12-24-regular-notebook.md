# 단골 수첩(3단계) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 가족과 지인을 단골로 등록하고 파일로 주고받으며, 그 단골이 점수 모드에 손님으로 오게 한다.

**Architecture:** 수첩의 검사, 합치기, 생일 판단은 `src/core/pack.ts`의 순수 함수다. 영업은 `ShiftRules.regulars`로 오늘 올 단골을 받고, 비어 있으면 골목 주민을 쓴다. 저장은 기존 IndexedDB의 별도 키이고, 화면은 HTML이다.

**Tech Stack:** TypeScript strict, Phaser 3.90, Vite, Vitest. 새 패키지는 넣지 않는다.

**Spec:** `GAME_SPEC.md` 5장 "단골 먼저", 6장, 9장 3단계.

## Global Constraints

- `src/core`는 순수 함수만 두고 Phaser를 import하지 않는다. 무작위는 `rng`, 오늘 날짜는 `Date`를 인자로 받는다.
- 실제 가족의 이름, 사진, 문구를 코드, 테스트, 저장소에 넣지 않는다.
- 문자열은 `textContent`로만 출력한다. `innerHTML` 금지.
- 폭 360px에서 누르는 영역은 48 × 48 CSS px 이상. 입력 글자는 16px 이상(아이폰이 화면을 확대하지 않게).
- 수첩은 최대 12명, 이름 1~10자, 한마디 0~3개 각 30자, 추억 문구 100자, 비밀 속 이름 10자, 파일 100KB.
- 만들지 않는 것: 추억 카드 화면과 `perfect` 세기, 장비, 설정, 서비스 워커(4단계).
- 5173 서버는 사용자의 것이다. 끄지 않는다. main에 합치지 않고 push하지 않는다.

## Review Focus

1. http 주소로 연 휴대폰에는 `crypto.randomUUID`와 `navigator.share`가 없다: 등록과 내보내기가 그래도 된다. (Task 1, 4)
2. 다른 창에서 이미 12명을 채운 뒤 추가하거나 합침: 적용하지 않고 이유를 알린다. (Task 1, 4)
3. 좋아하는 속이 아직 안 열린 단골의 예고: 실제 주문에 들어간 속의 무늬를 보인다. (Task 2)
4. 10자 이름이 좁은 손님 자리에서 넘치지 않는다. (Task 3)
5. 저장된 수첩의 한 명이 깨졌을 때: 나머지 단골은 남는다. (Task 1)

## 문서에 없어 정한 것

- 얼굴은 머리 6, 안경 3, 모자 4, 목도리 4가지다. 파일의 번호가 범위를 벗어나면 틀린 파일로 본다.
- 글자 수는 앞뒤 빈칸을 빼고 센다. 빈 한마디는 버린다. 같은 `id`가 한 파일에 둘 있으면 틀린 파일이다.
- 수첩 단골은 좋아하는 속이 안 열렸어도 온다(골목 주민은 다른 주민을 고른다).
- 다시 돌 때마다 생일 단골이 먼저다.
- 한마디는 단골이 자리에 설 때 안내 줄에 하나를 무작위로 보여 준다.
- 카카오톡 등 앱 안의 브라우저로 처음 열면 기본 브라우저를 먼저 권한다. "여기서 그냥 하기"도 된다.
- 내보내기는 파일 공유가 되면 공유 창을, 안 되면 내려받기를 쓴다.

## 완료 조건과 작업

| 완료 조건 | 작업 |
| --- | --- |
| 등록, 수정, 삭제, 내보내기, 불러오기 | 1, 4 |
| 다섯 번째 손님마다, 생일 먼저 | 2, 3 |
| 잘못된 파일에도 기존 데이터 유지 | 1, 4 |
| 단톡방 링크에서 안내 | 5 |
| 아이폰과 안드로이드 사이 파일 이동 | 1, 4 (실제 기기 확인은 사용자) |

## Task 1: 수첩 데이터와 저장

**Files:** Create `src/core/pack.ts`, `tests/pack.test.ts`; Modify `src/storage/store.ts`, `src/storage/save.ts`와 그 테스트

**Produces:** `Regular`, `RegularPack`, `AVATAR_PARTS`, `createPack()`, `parseRegular(raw)`, `parsePack(raw)`, `parsePackFile(text)`, `readPack(raw)`, `mergePacks(mine, incoming)`, `putRegular(pack, regular)`, `removeRegular(pack, id)`, `isBirthday(birthday, today)`, `newId(bytes)`, `createPackStore(backend)`, `keepRegulars(save, ids)`. 실패할 수 있는 함수는 `{ ok: true, value } | { ok: false, reason }`을 돌려준다.

- [ ] 형식, 버전, 길이, 개수, 날짜, 중복, 12명 초과의 실패 테스트를 쓰고 구현한다
- [ ] 저장소를 자료형에 매이지 않게 넓히고, 수첩은 키 `pack`에 저장한다

## Task 2: 영업 규칙

**Files:** Modify `src/core/orders.ts`, `scoring.ts`, `shift.ts`, `shiftActions.ts`, `modes/score.ts`와 그 테스트

**Produces:** `Visitor`(이름, 좋아하는 속, 안 먹는 속, 얼굴, 한마디, 오늘 생일), `toVisitors(regulars, today)`, `ShiftRules.regulars`, `regularLine` 이벤트

- [ ] 생일 먼저, 한 번씩 돈 뒤 다시, 한 명이면 매번, 안 먹는 속 제외, 생일 2배(단골·콤보 보너스 제외)를 테스트로 쓰고 구현한다

## Task 3: 영업 화면

**Files:** Create `src/ui/avatarShapes.ts`; Modify `drawSell.ts`, `sellHud.ts`, `messages.ts`, `SellScene.ts`

- [ ] 얼굴을 도형 목록으로 만들어 캔버스와 수첩 화면이 같이 쓴다. 생일이면 고깔모자를 씌운다
- [ ] 비밀 속 이름을 단추와 안내에 쓰고, 긴 이름은 자리에 맞춰 줄인다

## Task 4: 수첩 화면과 파일

**Files:** Create `src/ui/notebookScreens.ts`, `src/notebook.ts`, `src/storage/packFile.ts`; Modify `src/ui/screens.ts`, `src/app.ts`, `src/style.css`

- [ ] 목록, 편집, 삭제 확인, 비밀 속 이름, 불러오기(합치기/바꾸기) 화면을 만든다
- [ ] 틀린 파일은 이유를 보여 주고 아무것도 바꾸지 않는다

## Task 5: 앱 안 브라우저 안내와 확인

**Files:** Modify `src/ui/platform.ts`, `src/ui/screens.ts`, `tests/platform.test.ts`, `GAME_SPEC.md`

- [ ] 카카오톡 등의 판별을 테스트하고 안내를 붙인다
- [ ] 테스트, 타입 검사, 빌드, 브라우저 확인 뒤 명세를 고친다
