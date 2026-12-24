import { drawResultPoster, RESULT_SIZE, type ResultPoster } from "../art/posters";

/** 결과 이미지 파일. 만들지 못하는 기기에서는 null */
export async function resultImage(result: ResultPoster): Promise<File | null> {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = RESULT_SIZE.w;
    canvas.height = RESULT_SIZE.h;
    drawResultPoster(canvas.getContext("2d")!, result);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob && new File([blob], "꼬리부터한입-결과.png", { type: "image/png" });
  } catch {
    return null;
  }
}
