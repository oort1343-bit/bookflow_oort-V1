// 그림(data:image/png... 형태)을 클립보드에 복사하기
// 성공하면 true, 실패하면 false 를 돌려줘요
export async function copyImage(dataUrl) {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    // 2초 안에 안 끝나면 포기 (화면이 멈춰 있지 않게)
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("시간 초과")), 2000));
    await Promise.race([
      navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]),
      timeout,
    ]);
    return true;
  } catch (err) {
    console.log("클립보드 복사 실패:", err);
    return false;
  }
}

// 캡쳐 그림 주소 (electron/main.cjs 에서 등록한 capture:// 주소)
export const capUrl = (file) => `capture://img/${file}`;
