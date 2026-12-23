# 점수 모드(2단계) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 첫 실행 튜토리얼 뒤 바로 시작하는 점수 모드 "오늘의 장사"를 한 판 끝까지 할 수 있게 만든다.

**Architecture:** 영업 규칙은 `src/core`의 순수 함수 `(state, 입력) -> { state, events }`이다. `shift.ts`가 두 모드 공통 진행을 맡고 `modes/score.ts`가 난이도 값과 생명을 정한다. Phaser 장면은 상태를 그리고 터치를 전달하기만 하며, 시작·정지·종료 화면은 HTML이다. 저장은 IndexedDB 한 항목이다.

**Tech Stack:** TypeScript strict, Phaser 3.90, Vite, Vitest. 새 패키지는 넣지 않는다.

**Spec:** `GAME_SPEC.md` (11장은 1단계용이라 무시). 분위기는 `꼬리부터 한입 (가제) 게임 기획서.md`.

## Global Constraints

- `src/core`는 순수 함수만 두고 Phaser를 import하지 않는다. 무작위는 `rng: () => number`(0 이상 1 미만)를 인자로 받는다.
- 게임 수치는 `src/config/balance.ts`에만 둔다. 바꾸거나 더하면 `GAME_SPEC.md` 4장 표도 같은 커밋에서 고친다. 코드에 수치를 다시 적지 않는다. 연출 시간과 화면 치수는 수치에 들지 않는다.
- 조작은 전부 터치 한 번(`pointerdown` 또는 HTML 단추). 스와이프, 끌기, 길게 누르기 금지.
- 굽기 상태는 색으로만 알린다. 김과 타이머 숫자 금지.
- 그림은 단순한 도형. 소리, 진동, 이미지 파일 없음.
- 만들지 않는 것: 단골 수첩, 생일, 장비, 하드 난이도, 14일 모드, 여유 모드, 설정 화면, 결과 공유, 서비스 워커.
- 실제 가족의 이름, 사진, 문구를 넣지 않는다. 화면 문구는 한국어, `innerHTML` 금지(`textContent` 사용).
- 폭 360px 화면에서 누르는 영역은 모두 48 × 48 CSS px 이상.
- 규칙은 실패하는 테스트를 먼저 쓰고 구현한다.
- 5173 포트의 개발 서버는 사용자의 것이다. 끄거나 다시 켜지 않는다. 새 서버도 켜지 않는다.
- main에 합치지 않고, push하지 않는다. `2단계 시작 프롬프트.md`는 사용자의 파일이니 커밋하지 않는다. `git add`는 파일 이름을 적어서 한다.
- 커밋 메시지는 한국어로 쓰고 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`로 끝낸다.
- 1단계의 `BakeScene`과 기존 테스트를 지우지 않는다.

## Review Focus

1. 저장소를 못 쓰거나(사생활 보호 모드) 저장된 값이 깨졌을 때: 기본값으로 시작하고 게임은 계속된다. (Task 5)
2. 손님 간격이 4.5초라 예고 8초보다 짧을 때: 그래도 단골은 8초 이상 전에 한 번만 예고된다. (Task 2)
3. 생명이 1개일 때 두 손님이 같은 프레임에 떠남: 생명은 0이고 음수가 되지 않으며, 한 번만 끝난다. (Task 2)
4. 정지하거나 끝난 뒤, 또는 고른 진열대 칸이 비었을 때의 터치: 아무 일도 일어나지 않는다. (Task 3, 7)
5. 영업 중에 주소창이 접히거나 화면 크기가 바뀜: 판이 그대로 이어지고 단추 위치만 바뀐다. (Task 7)

## 문서에 없어 정한 것

- 자리가 비면 같은 진행 안에서 줄의 손님이 바로 선다. 단골은 줄에서 다른 단골 뒤, 일반 손님 앞에 낀다.
- 일반 손님의 주문과 성격은 도착할 때, 단골의 주문은 예고할 때의 값으로 정한다.
- 단골 역할 주민도 좋아하는 속이 열린 주민이 한 번씩 다 온 뒤에 다시 돈다.
- 단골 예고는 예상 도착 시각으로 계산한다. 줄이 막혀 도착이 밀리면 예고가 8초보다 길어질 수 있다.
- 변덕쟁이는 한 종류를 개수째로 바꾼다. 돌려주는 5초도 처음 인내심을 넘지 않는다. 고민하는 표정은 `traits.fickle.warnFromSec: 3`으로 둔다.
- 덤은 값을 받지 않으므로 `light`부터 준다. 같은 판정이면 먼저 놓인 것부터다.
- `under`를 받고 주문이 끝난 손님도 2초 남고 덤도 받을 수 있지만, 웃지 않고 시무룩하다.
- 두 번째 실행부터는 시작 화면이 먼저 나온다. "튜토리얼 다시 보기"는 설정이 생기기 전까지 시작 화면에 작은 단추로 둔다.
- 튜토리얼에서 `light`는 통과시키고 갈색까지 기다리면 더 좋다고 알려 준다.
- 저장 형식은 6장의 `SaveData` 전체 모양을 처음부터 쓴다. 다음 단계에서 옮기지 않기 위해서다.

## 9장 2단계 완료 조건과 작업

| 완료 조건 | 작업 |
| --- | --- |
| 첫 실행 튜토리얼 뒤 바로 점수 모드 | 4, 7 |
| 생명 3개, 난이도 변화, 종료 화면, 다시 하기 | 2, 7 |
| 점수에 따라 속재료 열림과 안내 | 2, 3, 7 |
| 손님 생성, 주문, 섞은 주문, 인내심, 완성 보너스 | 1, 2, 3 |
| 콤보, 덤, 성격 3종 | 1, 2, 3, 6 |
| `under` 생명, `light` 콤보 | 1, 2, 3 |
| 버리기, `under` 보너스 제외 | 1, 3, 7 |
| 단골 예고, 새치기, 10초 보너스, 인내심 감소 | 1, 2, 3, 7 |
| 정지, 계속하기, 그만하기 | 7 |
| 360px에서 48px | 6, 7 |
| 아이폰 홈 화면 안내 | 5, 7 |
| 최고 기록과 지갑 유지 | 5, 7 |

## File Structure

```text
src/core/orders.ts        손님, 주문, 성격, 단골 고르기
src/core/scoring.ts       값, 보너스, 콤보
src/core/shift.ts         영업 진행과 입력
src/core/modes/score.ts   점수 모드 값과 생명
src/core/tutorial.ts      튜토리얼 단계
src/storage/save.ts       SaveData 기본값, 검사, 기록 반영
src/storage/store.ts      불러오기와 저장(IndexedDB, 실패 처리)
src/ui/platform.ts        아이폰, 홈 화면 앱 판별
src/ui/screens.ts         시작, 홈 화면 안내, 정지, 종료 (HTML)
src/scenes/sellLayout.ts  영업 화면 배치
src/scenes/drawSell.ts    손님, 말풍선, 생명 그림
src/scenes/SellScene.ts   영업 장면
src/app.ts                화면 흐름과 저장 연결
src/main.ts               ?trial이면 BakeScene, 아니면 app
```

---

### Task 1: 주문과 값 계산

**Files:** Create `src/core/orders.ts`, `src/core/scoring.ts`, `tests/orders.test.ts`, `tests/scoring.test.ts`. Modify `src/config/balance.ts`, `GAME_SPEC.md`(4장 `fickle`에 `warnFromSec: 3`).

**Interfaces — Produces:**

```ts
// orders.ts
export type Rng = () => number;
export type Order = Partial<Record<FillingId, number>>; // 0개인 종류는 키를 두지 않는다
export type TraitId = "hasty" | "fickle" | "chatty";
export interface AlleyRegular { readonly name: string; readonly favorite: FillingId }
export const ALLEY_REGULARS: readonly AlleyRegular[]; // 5장 표의 여섯 명
export function orderSize(order: Order): number;
export function orderKinds(order: Order): FillingId[];
export function createOrder(open: readonly FillingId[], max: number, rng: Rng, favorite?: FillingId): Order;
export function pickRegular(open: readonly FillingId[], seen: readonly string[], rng: Rng): { regular: AlleyRegular; seen: string[] };
export function pickTrait(open: readonly TraitId[], chance: number, rng: Rng): TraitId | null;
export function changeOrder(order: Order, open: readonly FillingId[], rng: Rng): Order | null; // 못 바꾸면 null

// scoring.ts
export function bunPrice(filling: FillingId, grade: Bun["grade"]): number;
export function comboBonus(combo: number): number;
export interface Completion { size: number; gotUnder: boolean; allPerfect: boolean; combo: number /* 오른 뒤의 값 */; regularInTime: boolean; hasty: boolean }
export function completionPay(c: Completion): { order: number; combo: number; regular: number; tip: number };
```

- [ ] **Step 1: 실패하는 테스트.** `tests/orders.test.ts`. 확률은 고정 순서 rng와 시드 있는 rng(mulberry32, `tests/rng.ts`에 `seeded(seed): Rng`, `sequence(...values): Rng`)로 확인한다.
  - `createOrder`를 시드 rng로 4000번: 개수 1, 2, 3이 각각 1/3 ± 0.05. 2개 이상 중 두 종류가 1/2 ± 0.05. 두 종류면 각 1개 이상. 열린 속만 나온다. 두 종류를 넘지 않는다. 열린 속이 하나면 늘 한 종류.
  - `favorite: "custard"`면 1000번 모두 custard가 1 이상. 열리지 않은 favorite이면 열린 속 안에서 고른다.
  - `pickRegular(["redbean","custard"], [], rng)`를 `seen`을 이어 가며 4번: 1·2번째가 서로 다르고, 3·4번째도 서로 다르며, 모두 "두부집 달래" 또는 "우산 장수 보슬".
  - `pickTrait([], 1, rng)`는 null. `pickTrait(["hasty"], 0.2, sequence(0.19, 0))`는 "hasty", `sequence(0.2)`는 null.
  - `changeOrder({redbean:2, custard:1}, ["redbean","custard","cheese"], rng)`: 합계 3, 종류 2, cheese 포함, 원래 종류 하나와 그 개수가 남는다. `changeOrder({redbean:1, custard:1}, ["redbean","custard"], rng)`는 null. 입력 객체는 그대로다.
- [ ] **Step 2: 실패하는 테스트.** `tests/scoring.test.ts`
  - `bunPrice`: redbean light 10, under 5, perfect 16. custard under 6. mintchoco under 7.
  - `comboBonus`: 0·1·2 → 0, 3·5 → 3, 6·20 → 5.
  - `completionPay`: `{size:3, 모두 perfect, combo:3, regularInTime:true, hasty:false}` → `{order:6, combo:3, regular:15, tip:0}`. `light` 섞임(`allPerfect:false`, combo 5) → combo 0, order 유지. `gotUnder`면 네 값이 모두 0(단골, 성급한 손님 포함). hasty면 tip 4.
- [ ] **Step 3:** `npx vitest run tests/orders.test.ts tests/scoring.test.ts` → 모듈이 없어 FAIL.
- [ ] **Step 4:** 위 서명대로 구현한다. 두 종류로 나눌 때 첫 종류의 개수는 1부터 size-1까지 같은 확률이다.
- [ ] **Step 5:** `npm test && npm run typecheck` → 모두 PASS.
- [ ] **Step 6:** 커밋 `주문 생성과 값 계산`.

---

### Task 2: 영업 시간 진행과 점수 모드 값

**Files:** Create `src/core/shift.ts`, `src/core/modes/score.ts`, `tests/shift.test.ts`, `tests/score.test.ts`.

**Interfaces — Consumes:** Task 1 전부. `baking.ts`의 `advance`, `clampDelta`, `createMold`, `Mold`, `Bun`, `Grade`.

**Produces:**

```ts
// shift.ts
export interface ShiftRules {
  readonly moldCount: number; readonly heatRate: number; readonly perfectTo: number;
  readonly trayCapacity: number; readonly seats: number; readonly queueMax: number;
  readonly firstArrivalSec: number; readonly traitChance: number;
  readonly regularEvery: number | null;       // null이면 단골이 오지 않는다
  readonly regularBonusWithinSec: number;
  arrivalSec(elapsed: number): number;
  patienceSec(elapsed: number): number;
  orderMax(elapsed: number): number;
  openFillings(score: number): readonly FillingId[];
  openTraits(elapsed: number): readonly TraitId[];
  isOver(state: ShiftState): boolean;
}
export interface Guest { readonly id: number /* 도착 순번, 1부터 */; readonly regular: AlleyRegular | null; readonly trait: TraitId | null; readonly order: Order }
export interface Customer extends Guest {
  readonly seatOrder: number; readonly seatedFor: number;
  readonly patience: number; readonly patienceMax: number;
  readonly remaining: Order; readonly given: number;
  readonly gotUnder: boolean; readonly allPerfect: boolean;
  readonly servedFor: number | null;          // null이면 아직 기다리는 중
  readonly missCounted: boolean; readonly changeDone: boolean;
}
export interface ShiftState {
  readonly elapsed: number; readonly molds: readonly Mold[]; readonly tray: readonly Bun[];
  readonly seats: readonly (Customer | null)[]; readonly queue: readonly Guest[];
  readonly arrivals: number; readonly nextArrivalAt: number;
  readonly upcoming: { readonly regular: AlleyRegular; readonly order: Order } | null;
  readonly regularsSeen: readonly string[]; readonly seated: number; // 지금까지 자리에 선 손님 수
  readonly score: number; readonly combo: number; readonly maxCombo: number;
  readonly misses: number; readonly over: boolean;
}
export type ShiftEvent =
  | { type: "regularNotice"; name: string; filling: FillingId }
  | { type: "left"; seat: number } | { type: "disappointed"; seat: number }
  | { type: "orderChanged"; seat: number } | { type: "over" }
  | { type: "baked"; mold: number; grade: Grade } | { type: "trayFull"; mold: number }
  | { type: "paid"; seat: number; amount: number }
  | { type: "completed"; seat: number; combo: number; regularBonus: boolean }
  | { type: "extra"; seat: number } | { type: "unlocked"; filling: FillingId };
export interface ShiftResult { readonly state: ShiftState; readonly events: readonly ShiftEvent[] }
export function createShift(rules: ShiftRules): ShiftState;
export function advanceShift(state: ShiftState, deltaSec: number, rules: ShiftRules, rng: Rng): ShiftResult;
export function seatGuest(guest: Guest, patienceSec: number, seatOrder: number): Customer; // 성급한 손님 배율은 여기서 곱한다
export function patienceRatio(customer: Customer): number; // 0~1, 인내심이 무한이면 1
export function isPondering(customer: Customer): boolean;  // 변덕쟁이가 warnFromSec부터 바꾸기 전까지, 하나도 못 받았을 때

// modes/score.ts
export const SCORE_RULES: ShiftRules;
export function livesLeft(state: ShiftState): number; // max(0, BALANCE.score.lives - misses)
```

`advanceShift` 처리 순서: ① `over`면 그대로 돌려준다 ② `clampDelta`를 한 번만 걸고 `elapsed`를 더한다 ③ 틀을 익힌다 ④ 자리 손님: `gotUnder`인 채 완성했고 `missCounted`가 아니면 misses +1과 `disappointed`(콤보는 건넬 때 이미 0), `servedFor`가 `extra.windowSec` 이상이면 자리를 비운다. 기다리는 손님은 인내심을 줄이고 0 이하가 되면 떠나며 misses +1, combo 0, `left`(`gotUnder`여도 1만). 변덕쟁이는 `changeAfterSec`에 한 번 판단한다 ⑤ `rules.isOver`면 `over: true`와 `over` 이벤트를 한 번 내고 끝낸다 ⑥ 단골 예고 ⑦ 도착(한 번에 한 명) ⑧ 빈자리에 앞에서부터 앉힌다(인내심은 이때의 `patienceSec(elapsed)`).

예고 시각은 다음 알고리즘으로 구하고, `upcoming`이 null이고 `at - elapsed <= noticeSec + maxDeltaSec`(한 프레임 늦게 알아채도 8초가 남도록)일 때 예고한다:

```ts
let at = Math.max(state.nextArrivalAt, state.elapsed);
for (let n = state.arrivals + 1; n % every !== 0; n++) at += rules.arrivalSec(at);
```

도착 조건은 `elapsed >= nextArrivalAt && queue.length < queueMax`(먼저 빈자리에 앉힐 수 있으면 앉힌 뒤 센다). 도착하면 `nextArrivalAt = elapsed + arrivalSec(elapsed)`. 순번이 `regularEvery`의 배수이고 `upcoming`이 있으면 단골이며, 줄의 마지막 단골 바로 뒤(없으면 맨 앞)에 넣고 `upcoming`을 비운다.

- [ ] **Step 1: 실패하는 테스트** `tests/score.test.ts`
  - `arrivalSec`: 0 → 11, 105 → 7.75, 210과 999 → 4.5. `patienceSec`: 0 → 25, 105 → 18.5, 210과 999 → 12. `orderMax`: 59.9 → 2, 60 → 3.
  - `openFillings`: 0·99 → 2종, 100 → 고구마까지 3종, 250 → 4종, 450 → 5종, 700 → 6종.
  - `openTraits`: 39.9 → [], 40 → hasty, 80 → +fickle, 120 → +chatty.
  - `livesLeft`: misses 0 → 3, 3 → 0, 4 → 0. `isOver`: misses 2 → false, 3 → true.
- [ ] **Step 2: 실패하는 테스트** `tests/shift.test.ts`. 시간은 0.1초씩 진행하는 도우미 `run(state, seconds, rules, rng)`(이벤트를 모아 돌려줌)를 쓰고, 필요하면 `{...SCORE_RULES, 바꿀 값}`과 손으로 만든 손님을 쓴다.
  - 첫 손님은 2초에 도착해 바로 자리에 서고 인내심이 `patienceSec(2)`에 가깝다. 두 번째는 첫 도착 뒤 `arrivalSec(2)`초.
  - `advanceShift(state, 30, …)` 뒤 `elapsed`는 0.1이고 틀의 익힘과 손님의 인내심도 0.1초만큼만 변한다.
  - 자리 3명과 줄 3명이면 네 번째 줄 손님은 오지 않는다. 자리가 나면 그 순간 도착하고 다음 간격을 그때부터 잰다.
  - 줄에 있는 동안 `patienceSec`이 달라지면, 자리에 서는 순간의 값을 쓴다.
  - 인내심이 다하면 `left`, misses 1, combo 0, 이미 번 score는 그대로. `gotUnder`인 채 떠나도 misses는 1.
  - 생명 1개(misses 2)에서 두 손님이 같은 프레임에 떠나면 `over` 이벤트가 정확히 한 번, `livesLeft` 0. 이후 `advanceShift`는 같은 state와 빈 events.
  - `gotUnder`로 완성한 손님(손으로 만든 상태)은 다음 진행에서 misses +1, 그다음 진행에서는 더 늘지 않는다.
  - 완성한 손님은 `servedFor` 2초에 자리를 비운다.
  - 단골: 자리를 비워 주며 진행하면 5번째·10번째 도착만 단골이고, 예고는 각각 한 번이며 예고부터 도착까지 8초 이상 8.5초 이하다. `arrivalSec`이 늘 4.5초인 규칙에서도 같다. 예고한 이름과 도착한 이름이 같고, 주문에 예고한 속이 1개 이상이다.
  - 줄이 `[일반, 일반]`일 때 온 단골은 맨 앞, 줄이 `[단골, 일반]`이면 두 번째에 서며, 서 있던 손님은 그대로다. 줄이 가득 차면 예고한 단골의 도착이 미뤄질 뿐 `upcoming`은 유지된다.
  - 성급한 손님의 `patienceMax`는 0.7배. 단골에게는 성격이 없다. `traitChance: 1`이고 40초가 지나면 성격이 붙는다.
  - 변덕쟁이: 5초까지 `given` 0이면 `orderChanged` 한 번, 개수 유지, 인내심 +5(상한은 `patienceMax`). 하나라도 받았거나 바꿀 속이 없으면 그대로이고 인내심도 돌려주지 않는다. `isPondering`은 2.9초 false, 3초 true, 바꾼 뒤 false.
- [ ] **Step 3:** `npx vitest run tests/score.test.ts tests/shift.test.ts` → FAIL(모듈 없음).
- [ ] **Step 4:** 구현한다. `SCORE_RULES`는 모든 값을 `BALANCE`에서 읽는다(`moldCount`는 `mold.columns * mold.rows`, `heatRate` 1, `perfectTo`는 `doneness.perfectTo`, `trayCapacity`는 `tray.initial`, `seats`는 `customers.maxWaiting`).
- [ ] **Step 5:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 6:** 커밋 `영업 진행과 점수 모드 난이도`.

---

### Task 3: 굽기, 건네기, 덤, 버리기 입력

**Files:** Modify `src/core/shift.ts`. Create `tests/shiftActions.test.ts`, `tests/shiftPlay.test.ts`.

**Interfaces — Consumes:** Task 1, 2의 타입. **Produces** (`shift.ts`에 추가. `shift.ts`가 350줄을 넘으면 입력 함수를 `src/core/shiftActions.ts`로 나누고 `shift.ts`에서 다시 내보낸다):

```ts
export function tapMold(state: ShiftState, index: number, filling: FillingId | null, rules: ShiftRules): ShiftResult;
export function tapSeat(state: ShiftState, seat: number, rules: ShiftRules): ShiftResult; // 기다리면 건네기, 완성했으면 덤
export function discardBun(state: ShiftState, filling: FillingId): ShiftResult;
```

모두 `over`이거나 할 일이 없으면 받은 state를 그대로(`toBe`) 돌려주고 events는 비운다.

- [ ] **Step 1: 실패하는 테스트** `tests/shiftActions.test.ts`
  - `tapMold`: 빈 틀 → 반죽 → (0.2초 뒤) 속 → (0.4초 뒤) 뒤집기 → (0.4초 뒤) 꺼내기. 보호 시간 안의 누르기, `filling` null, 열리지 않은 속은 무시. 꺼내면 `baked`, 탄 것은 `baked`(burnt)이며 진열대·콤보·misses가 그대로. 가득 차면 `trayFull`이고 틀은 그대로.
  - 건네기: 진열대 `[under 팥, perfect 팥]`이면 perfect부터. 주문에 없는 종류만 있으면 무시. 하나 줄 때마다 `score`에 `bunPrice`가 바로 더해지고 `remaining`이 준다. 섞은 주문은 나눠 줘도 완성된다.
  - 완성: 팥 perfect 2개 → score 16+16+4 = 36, combo 1, `completed`. 3명째 완성은 +3, 6명째는 +5.
  - `light`가 섞이면 combo 유지, 콤보 보너스 없음, 완성 보너스 있음. `under`를 건네는 순간 combo 0이고, 완성해도 보너스·콤보·팁이 없으며 misses는 다음 `advanceShift`에서 1 는다. 이때 판 값은 이미 score에 있다.
  - 단골 10초 안 완성(팥 1개 perfect): 16+2+5 = 23이고, 먼저 선 기다리는 손님만 인내심이 3초 준다. 남은 인내심 2초 → 1초, 0.5초 → 0.5초. 나중에 선 손님, 웃는 손님, 줄은 그대로. 10초를 넘기거나 `light`만 섞인 경우: 각각 보너스 없음 / 있음.
  - 성급한 손님 완성 +4.
  - 덤: 완성 뒤 0.4초 전의 누르기는 무시. 그 뒤 주문했던 종류의 `light`부터 하나 주고 자리가 빈다. score·combo는 그대로. 기다리는 다른 손님만 +3초, 상한 `patienceMax`. 수다쟁이가 받으면 +6초. `under`만 있거나 주문에 없던 종류면 무시하고 손님이 남는다.
  - `discardBun`: 고른 종류에서 나쁜 판정부터 하나. 그 종류가 없으면 무시. score·combo·misses 그대로.
  - score가 99에서 100 이상으로 오르면 `unlocked` 고구마 한 번. 한 번에 두 기준을 넘으면 두 번.
  - `over` 상태에서 세 함수 모두 받은 state를 그대로 돌려준다.
- [ ] **Step 2:** `npx vitest run tests/shiftActions.test.ts` → FAIL(함수 없음).
- [ ] **Step 3:** 구현한다. 완성 때 순서는 온기 지급, 콤보, 다른 손님의 인내심 감소이다.
- [ ] **Step 4: 한 판 통합 테스트** `tests/shiftPlay.test.ts`. 시드 5개로 `SCORE_RULES` 판을 0.05초씩 진행하며 간단한 자동 플레이(0.3초마다 한 동작: 건넬 수 있으면 건네기 → 익힘 4.5 이상인 틀 뒤집기·꺼내기 → 자리 손님에게 모자란 속으로 굽기)를 돌린다. 매 진행마다 진열대 8 이하, 자리 3 이하, 줄 3 이하, combo ≤ maxCombo를 확인한다. 끝났을 때 `score`가 `paid` 금액의 합과 같고, misses ≥ 3이며, 600초 안에 끝난다. 아무것도 하지 않으면 score 0으로 60초 안에 끝난다.
- [ ] **Step 5:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 6:** 커밋 `굽기, 건네기, 덤, 버리기 규칙`.

---

### Task 4: 튜토리얼 규칙

**Files:** Create `src/core/tutorial.ts`, `tests/tutorial.test.ts`.

**Interfaces — Consumes:** `createShift`, `advanceShift`, `seatGuest`, `tapMold`, `tapSeat`, `discardBun`, `SCORE_RULES`. **Produces:**

```ts
export type TutorialStep = "pour" | "choose" | "fill" | "waitFront" | "flip" | "waitBack" | "takeOut" | "give" | "done";
export interface TutorialState {
  readonly shift: ShiftState; readonly filling: FillingId | null;
  readonly failed: { readonly grade: "under" | "burnt"; readonly side: "front" | "back" | "both" } | null; // 다음 반죽을 부으면 지운다
}
export const TUTORIAL_MOLD: number;       // 윗줄 가운데 칸. columns에서 계산한다
export const TUTORIAL_FILLING: FillingId; // "redbean"
export const TUTORIAL_RULES: ShiftRules;  // 도착 없음, 끝나지 않음, 열린 속은 팥 하나
export function createTutorial(): TutorialState; // 팥 1개를 주문한 손님이 인내심 Infinity로 가운데 자리에 서 있다
export function advanceTutorial(t: TutorialState, deltaSec: number): TutorialState;
export function chooseTutorialFilling(t: TutorialState, filling: FillingId): TutorialState;
export function tapTutorialMold(t: TutorialState, index: number): TutorialState;
export function tapTutorialSeat(t: TutorialState, seat: number): TutorialState;
export function tutorialStep(t: TutorialState): TutorialStep;
export function tutorialGuide(t: TutorialState): string;
```

안내 문구: pour "빈 틀을 눌러 반죽을 부어요" / choose "아래에서 팥을 골라요" / fill "틀을 눌러 팥을 넣어요" / waitFront "갈색이 될 때까지 기다려요" / flip "갈색이에요! 눌러서 뒤집어요" / waitBack "뒷면도 갈색이 될 때까지 기다려요" / takeOut "뒷면도 갈색! 눌러서 꺼내요" / give "손님을 눌러 건네요"(`light`면 "조금 일렀지만 괜찮아요. 손님을 눌러 건네요") / done "잘했어요! 이제 진짜 장사예요". 익는 면이 이미 탔으면 "까맣게 탔어요. 눌러서 뒤집어요" 또는 "까맣게 탔어요. 눌러서 치워요". `failed`가 있고 단계가 pour면 이유를 앞에 붙인다: under "앞면이/뒷면이/양쪽이 덜 익었어요. 갈색까지 기다려요. 다시 반죽부터!", burnt "너무 오래 두면 타요. 갈색일 때 눌러요. 다시 반죽부터!"

- [ ] **Step 1: 실패하는 테스트** `tests/tutorial.test.ts`
  - 처음부터 끝까지 진행하면 단계가 pour, choose, fill, waitFront, flip, waitBack, takeOut, give, done 순서다. 속을 미리 고르면 choose를 건너뛴다.
  - `flip`은 익힘 4부터, 7부터는 탔다는 문구다.
  - 60초를 기다려도 손님이 그대로이고 misses 0, `over` false, 다른 손님이 오지 않는다.
  - `TUTORIAL_MOLD`가 아닌 틀은 무시한다.
  - 앞면 1초에 뒤집고 뒷면 5초에 꺼내면 진열대가 비고 `failed`가 `{under, front}`, 단계는 pour, 문구에 "앞면이 덜 익었어요". 태우면 `{burnt, …}`. 다시 반죽을 부으면 `failed`가 null.
  - 두 면을 3초씩 구우면(`light`) give로 넘어가고 문구에 "조금 일렀지만".
- [ ] **Step 2:** `npx vitest run tests/tutorial.test.ts` → FAIL.
- [ ] **Step 3:** 구현한다. 굽기와 건네기는 `shift.ts` 함수를 그대로 쓴다.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** 커밋 `튜토리얼 규칙`.

---

### Task 5: 저장과 기기 판별

**Files:** Create `src/storage/save.ts`, `src/storage/store.ts`, `src/ui/platform.ts`, `tests/save.test.ts`, `tests/store.test.ts`, `tests/platform.test.ts`.

**Produces:**

```ts
// save.ts
export interface SaveData { /* GAME_SPEC.md 6장 그대로 */ }
export interface RunResult { readonly score: number; readonly combo: number }
export function createSave(): SaveData;             // story.currentDay 1, settings.sound·vibration true, 나머지 0·false·빈 값
export function parseSave(raw: unknown): SaveData;  // 틀린 항목만 기본값으로. version이 1이 아니거나 객체가 아니면 전부 기본값
export function finishTutorial(save: SaveData): SaveData;
export function applyRun(save: SaveData, run: RunResult): SaveData; // wallet += score, best.normal은 score와 combo를 따로 최댓값

// store.ts
export interface SaveBackend { read(): Promise<unknown>; write(value: SaveData): Promise<void> }
export function indexedDbBackend(): SaveBackend;    // DB "tail-first", 저장소 "save", 키 "main"
export interface SaveStore { load(): Promise<SaveData>; save(data: SaveData): Promise<boolean> } // 성공 여부. 던지지 않는다
export function createStore(backend: SaveBackend): SaveStore;

// platform.ts
export interface Device { userAgent: string; maxTouchPoints: number; standalone: boolean }
export function shouldGuideInstall(device: Device): boolean; // 아이폰·아이패드이고 홈 화면 앱이 아닐 때
export function currentDevice(): Device; // navigator.standalone 또는 display-mode: standalone
```

- [ ] **Step 1: 실패하는 테스트**
  - `applyRun`: wallet 10, best {score:100, combo:5}에 {score:80, combo:7} → wallet 90, best {100, 7}. {score:120, combo:2} → best {120, 7}. relaxed·hard 기록과 입력 객체는 그대로.
  - `parseSave`: `createSave()`를 JSON으로 오가도 같다. undefined, null, "x", {version:2} → 기본값. wallet이 -5, NaN, "3"이면 0이고 나머지 값은 유지. best가 없으면 0.
  - `createStore`: 저장 뒤 같은 backend로 만든 새 store가 같은 값을 읽는다. read가 거부하면 load는 기본값. write가 거부하면 save는 false이고 던지지 않는다. 연달아 저장하면 마지막 값이 남는다(먼저 부른 write가 늦게 끝나도).
  - `shouldGuideInstall`: iPhone Safari UA → true, 같은 UA에 standalone → false, "Macintosh" + maxTouchPoints 5(아이패드) → true, "Macintosh" + 0 → false, Android Chrome → false.
- [ ] **Step 2:** `npx vitest run tests/save.test.ts tests/store.test.ts tests/platform.test.ts` → FAIL.
- [ ] **Step 3:** 구현한다. `indexedDbBackend`는 부를 때 열고, `indexedDB`가 없거나 열기가 던지면 거부한다.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** 커밋 `기록 저장과 아이폰 판별`.

---

### Task 6: 영업 화면 배치와 그림

**Files:** Create `src/scenes/sellLayout.ts`, `src/scenes/drawSell.ts`, `tests/sellLayout.test.ts`. Modify `src/scenes/draw.ts`, `src/scenes/BakeScene.ts`(`drawMold`를 `draw.ts`로 옮겨 함께 쓴다. 보이는 모습은 그대로), `src/scenes/view.ts`(필요하면 `row`를 내보낸다).

**Produces:**

```ts
// draw.ts
export function drawMold(g: G, r: Rect, mold: Mold, perfectTo: number): void;

// sellLayout.ts
export interface SellLayout {
  lives: Rect; score: Rect; pause: Rect;    // 맨 위 줄. pause는 튜토리얼에서 건너뛰기 단추로 쓴다
  seats: Rect[]; banner: Rect;              // 손님, 그 아래 안내 한 줄
  molds: Rect[]; trayLabel: Rect;           // "진열대 5/8"
  tray: Rect[]; trash: Rect; fillings: Rect[];
}
export function createSellLayout(height: number, size: { columns: number; rows: number; seats: number; fillings: number }): SellLayout;
export interface TrayStack { readonly filling: FillingId; readonly count: number; readonly worst: Bun["grade"]; readonly mixed: boolean }
export function stackTray(tray: readonly Bun[], open: readonly FillingId[]): (TrayStack | null)[]; // 열린 속 순서, 없으면 null

// drawSell.ts
export function drawHearts(g: G, r: Rect, left: number, total: number): void;
export function drawCustomer(g: G, r: Rect, customer: Customer): void;  // 얼굴, 말풍선 무늬, 인내심 막대
export function bubbleItems(r: Rect, order: Order): { filling: FillingId; count: number; x: number; y: number; size: number }[]; // 개수 글자는 장면이 이 자리에 쓴다
```

배치: 맨 위 줄 → 손님 자리(자리 수만큼 같은 폭) → 안내(높이 34 이상) → 틀 → 진열대 이름표 → 진열대와 오른쪽 버리기 통 → 속재료. 진열대는 열린 속 수만큼 칸을 똑같이 나눈다. 여섯 칸과 버리기 통이 모두 48px 이상이어야 하므로 가장자리 여백과 칸 사이를 줄인다(폭 390 기준으로 한 칸 52.5 이상). 틀은 높이 170을 넘지 않는다.

그림(모두 도형): 손님은 얼굴 원과 몸. 기다리면 평범한 입, 인내심이 1/3 밑이면 처진 입, 완성하면 웃음, `gotUnder`로 완성하면 시무룩. 인내심은 막대 길이와 색으로 보인다. 단골은 주황 목도리와 별표. 성급한 손님은 치켜뜬 눈썹과 손목시계, 변덕쟁이는 짝짝이 눈썹과 갸웃한 물음표 모양 소품(`isPondering`이면 눈동자가 위로 가고 말풍선 테두리가 주황), 수다쟁이는 크게 벌린 입과 찻잔. 말풍선에는 `remaining`의 무늬만 그린다. 일반 손님의 옷 색은 `id`로 돌려쓴다.

- [ ] **Step 1: 실패하는 테스트** `tests/sellLayout.test.ts`
  - `tests/view.test.ts`의 PHONES 여섯 크기 × 열린 속 2·3·4·5·6: `pause`, `seats`, `molds`, `tray`, `trash`, `fillings`가 모두 실제 48px 이상(같은 scale 계산), 화면 안, 서로 겹치지 않는다. `banner`, `lives`, `score`, `trayLabel`도 화면 안이고 겹치지 않는다. PHONES는 `tests/phones.ts`로 옮겨 함께 쓴다.
  - 틀 수가 `columns * rows`, 자리 수가 `seats`.
  - `stackTray([팥 perfect, 팥 light, 슈크림 perfect], [팥, 슈크림, 고구마])` → 팥 {count 2, worst light, mixed true}, 슈크림 {1, perfect, false}, null.
  - `bubbleItems`: 두 종류면 두 개가 겹치지 않고 자리 안에 있다. 빈 주문이면 빈 배열.
- [ ] **Step 2:** `npx vitest run tests/sellLayout.test.ts` → FAIL.
- [ ] **Step 3:** 구현한다.
- [ ] **Step 4:** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** 커밋 `영업 화면 배치와 손님 그림`.

---

### Task 7: 영업 장면, HTML 화면, 앱 흐름

**Files:** Create `src/scenes/SellScene.ts`, `src/ui/screens.ts`, `src/app.ts`, `public/manifest.webmanifest`. Modify `src/main.ts`, `index.html`, `src/style.css`.

**Interfaces — Consumes:** Task 2~6 전부. **Produces:**

```ts
// SellScene.ts
export interface SellSceneData { kind: "tutorial" | "score"; onTutorialEnd(): void; onPause(): void; onEnd(result: RunResult): void }
export class SellScene extends Phaser.Scene { // key "sell"
  pauseShift(): void;  // 점수 모드에서 진행 중일 때만. 멈추고 onPause를 부른다. 이미 멈췄으면 아무 일도 없다
  resumeShift(): void;
  quitShift(): void;   // 그때까지의 점수로 onEnd를 한 번 부른다
}
// screens.ts — 한 번에 한 화면만 #ui에 띄운다
export function showHome(p: { best: RunResult; wallet: number; onStart(): void; onTutorial(): void }): void;
export function showInstallGuide(p: { onContinue(): void }): void;
export function showPause(p: { onResume(): void; onQuit(): void }): void;
export function showResult(p: { run: RunResult; best: RunResult; isNewBest: boolean; wallet: number; saved: boolean; onRetry(): void; onHome(): void }): void;
export function hideScreen(): void;
// app.ts
export function startApp(game: Phaser.Game): Promise<void>;
```

흐름:
- 저장을 읽는다 → `tutorialDone`이 false면 (아이폰 브라우저면 홈 화면 안내 →) 튜토리얼 → 저장 → 곧바로 점수 모드. true면 시작 화면.
- 튜토리얼 완료 단계에서 1.5초 뒤 `onTutorialEnd`. "건너뛰기"도 완료로 저장한다. 다시 보기도 끝나면 바로 점수 모드다.
- 판이 끝나거나 그만하면 `applyRun` → 저장 → 종료 화면. 다시 하기는 바로 새 판이다.
- `visibilitychange`로 숨으면 `pauseShift()`. 돌아와도 "계속하기"를 눌러야 이어진다.
- `?trial`이 주소에 있으면 `BakeScene`만 열고 app은 시작하지 않는다.

장면:
- `update`는 실제 경과 시간(`this.game.loop.rawDelta / 1000`)을 `advanceShift`/`advanceTutorial`에 넘긴다. 멈췄거나 끝났으면 진행과 누르기를 모두 무시한다.
- 맨 위: 하트 그림과 남은 수, 점수, 콤보("콤보 3", 0이면 "콤보 0"), 정지 단추. 튜토리얼에서는 생명·점수·콤보를 숨기고 정지 자리에 "건너뛰기".
- 안내 줄 우선순위: 잠깐 알림(새 속 "고구마 등장! 천천히 익어요" — `heatRate` 1보다 크면 "금방 익어요", 작으면 "천천히 익어요", 같으면 "팥처럼 익어요"; "진열대가 가득 찼어요"; 약 2.5초) → 단골 예고("두부집 달래 님이 골목에 들어섰어요" + 속 무늬, `upcoming`이 있는 동안 계속) → 줄 선 손님 수("줄 2명"). 새 속 알림이 두 개면 차례로 보여 준다.
- 손님 위로 "+16"처럼 번 온기, 떠날 때 생명이 주는 표시, 판정 문구(기존 `GRADE_LABEL`)를 띄운다. 단골은 이름을 보여 주고, 보너스 시간(`seatedFor <= regularBonusWithinSec`) 동안 이름표를 주황으로 켠다.
- 처음 고른 속은 팥(튜토리얼은 없음). 진열대 칸을 누르면 테두리로 표시하고 버리기 통이 켜진다. 고른 칸이 비면 선택을 푼다. 속재료 단추는 열린 것만 보인다.
- `resize`와 열린 속 수가 바뀔 때 배치만 다시 만들고 상태는 그대로 둔다. 장면이 끝나면 `resize`와 입력 구독을 푼다.
- 튜토리얼에서는 지금 눌러야 할 곳에 주황 테두리를 두른다. waitFront·waitBack에서는 두르지 않는다.

HTML: 단추 `min-height: 56px`, 폭 360에서도 넘치지 않게. 종료 화면 제목은 "오늘 장사 끝!", 점수·이번 판 최고 콤보·최고 기록·지갑, "다시 하기"를 가장 크게. 저장에 실패하면 "이번 기록을 저장하지 못했어요"를 보인다. 홈 화면 안내는 "공유 단추 → 홈 화면에 추가 → 새 아이콘으로 열기" 순서와 "나중에 추가하면 기록이 이어지지 않을 수 있어요", 단추 "여기서 그냥 하기". 큰 단추를 연달아 눌러도 한 번만 처리한다. `index.html` 제목은 "꼬리부터 한입 (가제)"(trial이면 뒤에 " - 손맛 시험판"), `apple-mobile-web-app-capable`·`mobile-web-app-capable`·`apple-mobile-web-app-title` 메타와 manifest(`display: standalone`, `orientation: portrait`, 색 `#1F2A44`, 아이콘 없음)를 넣는다.

- [ ] **Step 1:** `screens.ts`와 CSS를 만든다.
- [ ] **Step 2:** `SellScene`을 만든다. 규칙 판단을 장면에 다시 쓰지 않는다. 새 판단이 필요하면 `core`에 테스트와 함께 둔다. 문구를 고르는 함수 `unlockMessage(filling)`은 `src/scenes/messages.ts`에 두고 `tests/messages.test.ts`로 먼저 확인한다(고구마 "천천히", 치즈 "금방", 비밀 속 "팥처럼").
- [ ] **Step 3:** `app.ts`, `main.ts`, `index.html`, manifest를 잇는다. 개발 서버에서만 `window.__game`을 남긴다.
- [ ] **Step 4:** `npm test && npm run build` → PASS. `curl -s localhost:5173/src/app.ts`가 200인지 확인한다. 브라우저 확인은 지휘하는 쪽에서 한다.
- [ ] **Step 5:** 커밋 `점수 모드 화면과 흐름`.

---

### Task 8: 문서 맞추기

**Files:** Modify `GAME_SPEC.md`.

- [ ] **Step 1:** 브라우저에서 확인된 9장 2단계 항목만 `[x]`로 바꾼다(목록은 지시에 적힌다). 1단계의 남은 항목은 그대로 둔다.
- [ ] **Step 2:** 이 계획의 "문서에 없어 정한 것"을 `GAME_SPEC.md` 5·7장의 알맞은 자리에 짧게 옮긴다. 1단계 시험판은 주소에 `?trial`을 붙여 연다고 9장에 적는다.
- [ ] **Step 3:** 4장 코드 블록과 `src/config/balance.ts`가 같은지 비교한다(`trialHardHeatRates`는 시험판 전용이라 제외).
- [ ] **Step 4:** 커밋 `2단계 결정 사항을 명세에 반영`.
