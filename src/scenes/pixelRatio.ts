/** 고해상도 화면에서 흐려지지 않도록 캔버스를 이 배율로 그린다. */
export const PIXEL_RATIO = Math.min(Math.max(Math.ceil(window.devicePixelRatio || 1), 1), 3);
