export const BALANCE = {
  mold: { columns: 3, rows: 2 }, // 화면과 규칙 모두 이 값을 읽는다. 칸 수를 코드에 고정하지 않는다
  heatSpeed: 1.0, // 초당 익힘. 속재료와 모드의 heatRate를 곱한다
  doneness: { lightFrom: 2, perfectFrom: 4, perfectTo: 7, perfectToUpgraded: 8 }, // perfectTo부터 탄다
  maxDeltaSec: 0.1, // 멈췄다 돌아와도 한 번에 이만큼만 흐른다
  tapGuardSec: { battered: 0.2, cooking: 0.4 }, // 같은 틀을 연달아 눌러 생기는 실수를 막는다. battered는 1단계 시험판에서만 쓴다
  tray: { initial: 8, upgraded: 12 },
  customers: { maxWaiting: 3, orderMin: 1, maxKindsPerOrder: 2, mixedChance: 0.5 }, // mixedChance는 2개 이상 주문이 두 종류를 섞을 확률
  // 14일 모드의 일차별 난이도. patience는 초, regulars는 손님 수에 포함되는 단골 방문 수
  days: [
    { day: 1, lengthSec: 75, customers: 6, orderMax: 2, patienceSec: 25, regulars: 1, target: 120 },
    { day: 2, lengthSec: 75, customers: 7, orderMax: 2, patienceSec: 25, regulars: 1, target: 140 },
    { day: 3, lengthSec: 90, customers: 9, orderMax: 2, patienceSec: 25, regulars: 1, target: 170 },
    { day: 4, lengthSec: 90, customers: 10, orderMax: 2, patienceSec: 25, regulars: 1, target: 210 },
    { day: 5, lengthSec: 90, customers: 9, orderMax: 3, patienceSec: 22, regulars: 2, target: 260 },
    { day: 6, lengthSec: 90, customers: 10, orderMax: 3, patienceSec: 22, regulars: 2, target: 290 },
    { day: 7, lengthSec: 90, customers: 11, orderMax: 3, patienceSec: 22, regulars: 2, target: 320 },
    { day: 8, lengthSec: 105, customers: 13, orderMax: 3, patienceSec: 20, regulars: 2, target: 360 },
    { day: 9, lengthSec: 105, customers: 14, orderMax: 3, patienceSec: 20, regulars: 2, target: 380 },
    { day: 10, lengthSec: 105, customers: 15, orderMax: 3, patienceSec: 20, regulars: 2, target: 400 },
    { day: 11, lengthSec: 120, customers: 17, orderMax: 3, patienceSec: 20, regulars: 3, target: 440 },
    { day: 12, lengthSec: 120, customers: 18, orderMax: 3, patienceSec: 20, regulars: 3, target: 450 },
    { day: 13, lengthSec: 120, customers: 19, orderMax: 3, patienceSec: 18, regulars: 3, target: 470 },
    { day: 14, lengthSec: 120, customers: 20, orderMax: 3, patienceSec: 18, regulars: 3, target: 480 },
  ],
  // 점수 모드. rampSec 동안 from에서 to로 일정하게 변하고 그 뒤로는 유지한다
  score: {
    lives: 3,
    firstArrivalSec: 2,
    rampSec: 210,
    heatRate: 0.75,
    arrivalSec: { from: 12, to: 6 },
    patienceSec: { from: 35, to: 20 },
    orderMax: { first: 2, later: 3, laterFromSec: 60 },
    queueMax: 3,
    regularEvery: 5, // 다섯 번째 손님마다 단골
    traitChance: 0.2,
    relaxed: { lives: 5, patienceRate: 1.3, heatRate: 0.6 },
  },
  // 점수 모드의 하드 난이도
  hard: {
    unlockScore: 600,
    mold: { columns: 3, rows: 4 },
    heatRate: 0.6,
    maxWaiting: 4,
    arrivalSec: { from: 9, to: 4 },
    patienceSec: { from: 35, to: 18 },
    orderMax: { first: 2, later: 4, laterFromSec: 60 },
    regularBonusWithinSec: 15,
    tray: 12,
  },
  regularFirst: { noticeSec: 8, bonusWithinSec: 13, bonusPerItem: 5, othersPatienceLossSec: 3, minPatienceLeftSec: 1 },
  bonus: { perfect: 6, orderComplete: 2 },
  combo: [{ from: 3, bonus: 3 }, { from: 6, bonus: 5 }], // 모두 perfect로 연속 완료한 손님 수, 손님당 보너스
  extra: { guardSec: 0.4, windowSec: 2, othersPatienceGainSec: 3 }, // 덤
  traits: {
    countByDay: [{ fromDay: 5, count: 2 }, { fromDay: 8, count: 3 }, { fromDay: 11, count: 4 }],
    hasty: { unlockDay: 5, unlockSec: 40, patienceRate: 0.7, tip: 4 },
    fickle: { unlockDay: 8, unlockSec: 80, changeAfterSec: 5, warnFromSec: 3, patienceGainSec: 5 },
    chatty: { unlockDay: 11, unlockSec: 120, extraGainRate: 2 },
  },
  undercookedPriceRate: 0.5,
  birthdayMultiplier: 2,
  memoryCardPerfectCount: 10,
  threeStarRate: 1.2,
  relaxed: { heatRate: 0.7, patienceSec: 40, regularBonusWithinSec: 20 }, // 앞의 둘은 14일 모드에서만 쓴다
  // heatRate는 익는 속도, unlockScore는 점수 모드, unlockDay는 14일 모드에서 나오는 때
  fillings: [
    { id: "redbean", name: "팥", price: 10, heatRate: 1.0, unlockScore: 0, unlockDay: 1 },
    { id: "custard", name: "슈크림", price: 11, heatRate: 1.25, unlockScore: 0, unlockDay: 1 },
    { id: "sweetpotato", name: "고구마", price: 12, heatRate: 0.8, unlockScore: 100, unlockDay: 5 },
    { id: "mintchoco", name: "민트초코", price: 13, heatRate: 0.65, unlockScore: 250, unlockDay: 8 },
    { id: "cheese", name: "치즈", price: 14, heatRate: 1.5, unlockScore: 450, unlockDay: 10 },
    { id: "secret", name: "비밀 속", price: 15, heatRate: 1.0, unlockScore: 700, unlockDay: 12 }, // 이름 변경 가능
  ],
  upgrades: [
    { id: "fan", name: "대나무 부채", cost: 300 },
    { id: "wideTray", name: "넓은 진열대", cost: 900 },
    { id: "thickMold", name: "두꺼운 틀", cost: 1800 },
  ],
  // 1단계 시험판에서 비교할 12칸 굽기 속도. 하나로 정해지면 hard.heatRate에 옮기고 지운다
  trialHardHeatRates: [0.5, 0.7],
} as const;

export type FillingId = (typeof BALANCE.fillings)[number]["id"];
