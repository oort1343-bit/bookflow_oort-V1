// 🖼 썸네일 만들기
// PDF 는 첫 페이지를, 그림은 작게 줄여서 썸네일(JPG)로 만들어요.
// 삼성노트(.sdocx)는 압축 파일이라, 안에 든 그림 중 가장 큰 것으로 썸네일을 시도해요.
// (필기 자체를 다시 그리지는 못해요. 가장 확실한 건 삼성노트에서 PDF 로 내보내서 넣기)
// PDF 는 썸네일과 함께 안의 글자도 꺼내서, 찾기에서 PDF 내용까지 찾을 수 있게 해요.
import { unzipSync } from "fflate";

import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// PDF 도구는 커서 처음 필요할 때만 불러와요 (OS 가 빨리 켜지게)
let pdfjsPromise = null;
function pdfjsLib() {
  pdfjsPromise ??= import("pdfjs-dist").then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = workerUrl;
    return lib;
  });
  return pdfjsPromise;
}

const THUMB_W = 480; // 썸네일 너비 (px)

const toJpg = (canvas) => new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));

// PDF 열기 (보기 화면에서도 써요). 다 쓰면 closePdf(pdf) 로 닫아요.
const tasks = new WeakMap();
export async function openPdf(blob) {
  const data = new Uint8Array(await blob.arrayBuffer());
  const pdfjs = await pdfjsLib();
  const task = pdfjs.getDocument({ data });
  const pdf = await task.promise;
  tasks.set(pdf, task);
  return pdf;
}
export function closePdf(pdf) {
  if (pdf) tasks.get(pdf)?.destroy();
}

// PDF 한 페이지를 캔버스에 그리기
export async function renderPage(pdf, pageNo, canvas, width) {
  const page = await pdf.getPage(pageNo);
  const base = page.getViewport({ scale: 1 });
  const ratio = window.devicePixelRatio || 1;
  const viewport = page.getViewport({ scale: (width / base.width) * ratio });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${Math.round(viewport.height / ratio)}px`;
  await page.render({ canvas, viewport }).promise;
}

async function pdfThumb(blob) {
  const pdf = await openPdf(blob);
  const page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: THUMB_W / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // 투명한 PDF 도 하얀 종이처럼
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, viewport }).promise;
  const pages = pdf.numPages;
  const text = await pdfText(pdf).catch(() => "");
  closePdf(pdf);
  return { blob: await toJpg(canvas), pages, text };
}

// PDF 안의 글자 꺼내기 (앞쪽 30쪽, 최대 8000자까지만: 목록 저장소가 너무 커지지 않게)
const TEXT_PAGES = 30;
const TEXT_MAX = 8000;
async function pdfText(pdf) {
  let out = "";
  for (let i = 1; i <= Math.min(pdf.numPages, TEXT_PAGES) && out.length < TEXT_MAX; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    out += content.items.map((x) => x.str || "").join(" ") + "\n";
  }
  return out.replace(/[ \t]+/g, " ").trim().slice(0, TEXT_MAX);
}

// 삼성노트 파일 속 그림 찾기
async function sdocxThumb(blob) {
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()), {
    filter: (f) => /\.(png|jpe?g|webp|bmp)$/i.test(f.name) && f.originalSize > 2000,
  });
  const names = Object.keys(files);
  if (!names.length) return null;
  // "thumbnail", "cover" 같은 이름이 있으면 그걸, 없으면 가장 큰 그림
  const pick = names.find((n) => /thumb|cover|preview/i.test(n)) || names.sort((a, b) => files[b].length - files[a].length)[0];
  return imageThumb(new Blob([files[pick]]));
}

async function imageThumb(blob) {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, THUMB_W / bmp.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return { blob: await toJpg(canvas) };
}

// 썸네일을 못 만드는 종류면 null
export async function makeThumbnail(blob, kind) {
  if (kind === "pdf") return pdfThumb(blob);
  if (kind === "image") return imageThumb(blob);
  if (kind === "sdocx") return sdocxThumb(blob).catch(() => null);
  return null;
}
