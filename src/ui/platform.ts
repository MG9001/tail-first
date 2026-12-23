export interface Device {
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
}

/** 홈 화면에 추가하라고 안내할 기기인지. 아이패드는 맥이라고 알려 주므로 터치로 가린다 */
export function shouldGuideInstall({ userAgent, maxTouchPoints, standalone }: Device): boolean {
  const apple =
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && maxTouchPoints > 1);
  return apple && !standalone;
}

export function currentDevice(): Device {
  // navigator.standalone은 사파리에만 있다
  const { userAgent, maxTouchPoints, standalone } = navigator as Navigator & {
    standalone?: boolean;
  };
  return {
    userAgent,
    maxTouchPoints,
    standalone: standalone === true || window.matchMedia("(display-mode: standalone)").matches,
  };
}
