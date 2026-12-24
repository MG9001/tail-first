import { parsePackText, type Checked, type RegularPack } from "../core/pack";

export const PACK_FILE_BYTES = 100 * 1024;

export function exportPack(pack: RegularPack, today: Date): File {
  const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
    .map((part) => `${part}`.padStart(2, "0"))
    .join("");
  return new File([JSON.stringify(pack, null, 2)], `단골수첩-${date}.json`, {
    type: "application/json",
  });
}

/** 크기부터 보고 읽는다. 던지지 않는다 */
export async function readPackFile(file: Pick<File, "size" | "text">): Promise<Checked<RegularPack>> {
  if (file.size > PACK_FILE_BYTES) return { ok: false, reason: "파일이 100KB보다 커요" };
  try {
    return parsePackText(await file.text());
  } catch {
    return { ok: false, reason: "파일을 읽지 못했어요" };
  }
}
