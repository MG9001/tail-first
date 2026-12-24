import { afterEach, describe, expect, it, vi } from "vitest";
import { currentDevice, inAppBrowser, kakaoExternalUrl, shouldGuideInstall } from "../src/ui/platform";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";

const device = (userAgent: string, maxTouchPoints = 5, standalone = false) => ({
  userAgent,
  maxTouchPoints,
  standalone,
});

describe("shouldGuideInstall", () => {
  it("아이폰 사파리면 안내한다", () => {
    expect(shouldGuideInstall(device(IPHONE))).toBe(true);
  });

  it("홈 화면 앱이면 안내하지 않는다", () => {
    expect(shouldGuideInstall(device(IPHONE, 5, true))).toBe(false);
  });

  it("맥이라고 하면서 여러 곳을 누를 수 있으면 아이패드", () => {
    expect(shouldGuideInstall(device(MAC, 5))).toBe(true);
    expect(shouldGuideInstall(device(MAC, 0))).toBe(false);
  });

  it("안드로이드는 안내하지 않는다", () => {
    expect(shouldGuideInstall(device(ANDROID))).toBe(false);
  });
});

describe("inAppBrowser", () => {
  it.each([
    ["아이폰 카카오톡", `${IPHONE} KAKAOTALK 25.1.0`, "kakaotalk"],
    ["안드로이드 카카오톡", ANDROID.replace("Pixel 9)", "Pixel 9; wv)") + ";KAKAOTALK 2511000", "kakaotalk"],
    ["네이버", `${IPHONE} NAVER(inapp; search; 2000; 12.0.0)`, "other"],
    ["인스타그램", `${IPHONE} Instagram 300.0`, "other"],
    ["라인", `${IPHONE} Safari Line/14.0.0`, "other"],
    ["안드로이드 앱 안의 웹 화면", ANDROID.replace("Pixel 9)", "Pixel 9; wv)"), "other"],
    ["사파리", IPHONE, null],
    ["크롬", ANDROID, null],
    ["맥", MAC, null],
  ])("%s", (_, userAgent, expected) => {
    expect(inAppBrowser(userAgent)).toBe(expected);
  });

  it("카카오톡에서 밖으로 여는 주소에 지금 주소를 통째로 넣는다", () => {
    expect(kakaoExternalUrl("https://example.com/?a=1&b=2")).toBe(
      "kakaotalk://web/openExternal?url=https%3A%2F%2Fexample.com%2F%3Fa%3D1%26b%3D2",
    );
  });
});

describe("currentDevice", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stub(standalone: boolean | undefined, displayStandalone: boolean): void {
    vi.stubGlobal("navigator", { userAgent: IPHONE, maxTouchPoints: 5, standalone });
    vi.stubGlobal("window", {
      matchMedia: (query: string) => ({
        matches: displayStandalone && query === "(display-mode: standalone)",
      }),
    });
  }

  it.each([
    [undefined, false, false],
    [true, false, true],
    [undefined, true, true],
  ])("navigator.standalone %s, display-mode %s 이면 %s", (nav, display, expected) => {
    stub(nav, display);
    expect(currentDevice()).toEqual(device(IPHONE, 5, expected));
  });
});
