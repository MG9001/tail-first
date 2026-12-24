/** 새로 만든 배경음악 "달무리 골목". 한 칸은 8분음표이고 null은 쉰다. 숫자는 가온다(60) 기준의 음 높이다 */
export const STEP_SEC = 0.3;

const _ = null;

/** 다장조 다섯 음을 바탕으로 한 여덟 마디. 두 번째에는 끝만 바뀐다 */
const MELODY_A = [
  76, _, 74, 72, _, 69, 67, _,
  69, _, 72, _, 74, _, _, _,
  76, _, 79, 76, _, 74, 72, _,
  74, _, 71, _, 67, _, _, _,
] as const;
const MELODY_B = [
  69, _, 72, 76, _, 74, 72, _,
  69, _, 67, _, 64, _, _, _,
  65, _, 69, 72, _, 71, 69, _,
  71, _, 74, _, 72, _, _, _,
] as const;
const REST = Array.from({ length: 16 }, () => _);

export const MELODY: readonly (number | null)[] = [...MELODY_A, ...MELODY_B, ...MELODY_A, ...MELODY_B, ...REST];

/** 여덟 칸(한 마디)마다의 화음. 첫 음은 베이스다 */
const CHORDS = [
  [48, 64, 67], [45, 60, 64], [41, 60, 65], [43, 59, 62],
  [45, 60, 64], [48, 60, 64], [41, 57, 60], [43, 59, 62],
] as const;

export const chordAt = (step: number): readonly number[] => CHORDS[Math.floor(step / 8) % CHORDS.length]!;

export const frequency = (note: number): number => 440 * 2 ** ((note - 69) / 12);
