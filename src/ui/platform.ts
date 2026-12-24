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

/** 카카오톡은 기본 브라우저를 여는 주소가 있고, 다른 앱은 사람이 메뉴에서 열어야 한다 */
export type InAppBrowser = "kakaotalk" | "other";

/** 링크를 누른 앱 안에서 열렸는지. 이런 곳은 저장과 파일이 막히거나 따로 놀 수 있다 */
export function inAppBrowser(userAgent: string): InAppBrowser | null {
  if (/KAKAOTALK/i.test(userAgent)) return "kakaotalk";
  const others = /NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|DaumApps|KAKAOSTORY|; wv\)/;
  return others.test(userAgent) ? "other" : null;
}

export const kakaoExternalUrl = (url: string): string =>
  `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
