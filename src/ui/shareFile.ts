/** 공유 창으로 보내고, 안 되는 기기에서는 내려받는다. 누른 바로 그때 불러야 공유 창이 열린다. */
export async function shareFile(file: File): Promise<void> {
  // http 주소에는 share와 canShare가 없다
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      // 공유 창을 그냥 닫은 것이면 끝낸다
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
