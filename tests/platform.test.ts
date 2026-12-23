import { afterEach, describe, expect, it, vi } from "vitest";
import { currentDevice, shouldGuideInstall } from "../src/ui/platform";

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
