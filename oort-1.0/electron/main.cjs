const {
  app, BrowserWindow, ipcMain, screen, globalShortcut,
  desktopCapturer, protocol, shell,
} = require("electron");
const path = require("path");
const fs = require("fs");

const DEV_URL = "http://localhost:5173";
const APP_TITLE = "Oort";

// 화면 불러오기: 개발 중에는 Vite 서버(localhost:5173), 빌드된 .exe 에서는 함께 들어 있는 파일
function loadPage(win, query = {}) {
  if (app.isPackaged) {
    return win.loadFile(path.join(__dirname, "..", "build-web", "index.html"), { query });
  }
  const qs = new URLSearchParams(query).toString();
  return win.loadURL(qs ? `${DEV_URL}/?${qs}` : DEV_URL);
}
const CAPTURE_KEY = "Ctrl+Shift+Q"; // 📷 캡쳐 단축키 (바꾸고 싶으면 여기만 고치면 돼요)

let mainWin = null;   // Oort 메인 창
let capWin = null;    // 캡쳐할 때 화면 전체를 덮는 창
let screenShot = null; // 방금 찍은 화면 (그림 데이터)
let restoreMain = false; // 캡쳐 버튼으로 시작했으면 끝나고 메모장을 다시 보여주기
const stickies = {};  // 지금 열려 있는 포스트잇 창들

// 캡쳐 이미지가 저장될 폴더 (C:\Users\내이름\AppData\Roaming\memo-app\captures)
const capDir = () => path.join(app.getPath("userData"), "captures");

// 아카이브 앱의 파일이 저장될 폴더 (C:\Users\내이름\AppData\Roaming\oort-os\archive)
const archiveDir = () => path.join(app.getPath("userData"), "archive");

// 화면에서 <img src="capture://img/파일이름"> 으로 캡쳐 그림을,
// archive://f/파일이름 으로 아카이브 파일을 볼 수 있게 등록
protocol.registerSchemesAsPrivileged([
  { scheme: "capture", privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: "archive", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// Oort 메인 창
function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1100,
    height: 750,
    minWidth: 760,
    minHeight: 520,
    title: APP_TITLE,
    frame: false,       // 윈도우 기본 창 틀 없애기 (윗줄은 src/App.jsx 에서 직접 그려요)
    transparent: true,  // 둥근 모서리 바깥이 안 보이게
    // webviewTag: 앱 창 안에 인스타그램, 유튜브 뮤직 같은 웹사이트를 띄우는 <webview> 를 쓸 수 있게
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), webviewTag: true },
  });
  mainWin.on("page-title-updated", (e) => e.preventDefault()); // 창 제목은 항상 APP_TITLE
  // Ctrl+W, F11 은 일렉트론 기본 메뉴(오르트 전체 닫기, 전체 화면) 대신 화면으로 보내요.
  // 화면(src/App.jsx)에서 Ctrl+W 는 앱 창 닫기, F11 은 앱 창 크게/원래대로
  mainWin.webContents.on("before-input-event", (_e, input) => {
    const key = input.key.toLowerCase();
    mainWin.webContents.setIgnoreMenuShortcuts(((input.control || input.meta) && key === "w") || key === "f11");
  });
  loadPage(mainWin);
  mainWin.on("closed", () => {
    mainWin = null;
    normalBounds = null;
    fullBounds = null;
  });
}

// 창 윗줄의 빨강/노랑/초록 버튼
let normalBounds = null; // 최대화하기 전의 창 위치와 크기 (최대화 상태가 아니면 null)
ipcMain.on("win-control", (_event, action) => {
  if (!mainWin || mainWin.isDestroyed()) return;
  if (action === "close") mainWin.close();
  if (action === "minimize") mainWin.minimize();
  if (action === "maximize") {
    if (fullBounds) return setFull(false); // 전체 화면이면 최대화 버튼은 "원래대로"
    if (normalBounds) {
      mainWin.setBounds(normalBounds); // 원래 크기로
      normalBounds = null;
    } else {
      normalBounds = mainWin.getBounds();
      mainWin.setBounds(screen.getDisplayMatching(normalBounds).workArea); // 화면 가득
    }
    mainWin.webContents.send("win-maximized", !!normalBounds);
  }
});

// 🖥 전체 화면: 윈도우 작업 표시줄까지 덮어요 (F11, 설정 스위치 → src/shell/fullscreen.js)
// 투명·테두리 없는 창이라 setFullScreen 이 안 먹는 경우를 대비해 화면 크기로 직접 맞추기도 해요.
let fullBounds = null; // 전체 화면 전의 창 위치와 크기 (전체 화면이 아니면 null)
function setFull(on) {
  if (!mainWin || mainWin.isDestroyed()) return;
  if (on && !fullBounds) {
    if (normalBounds) {
      mainWin.setBounds(normalBounds); // 최대화 상태였으면 먼저 풀기
      normalBounds = null;
    }
    fullBounds = mainWin.getBounds();
    const area = screen.getDisplayMatching(fullBounds).bounds; // workArea 가 아니라 작업 표시줄 자리까지 포함
    mainWin.setFullScreen(true);
    mainWin.setBounds(area);
  } else if (!on && fullBounds) {
    const back = fullBounds;
    fullBounds = null;
    mainWin.setFullScreen(false);
    mainWin.setBounds(back);
  }
  mainWin.webContents.send("win-fullscreen", !!fullBounds);
  mainWin.webContents.send("win-maximized", !!fullBounds || !!normalBounds); // 둥근 모서리 끄기/켜기
}
ipcMain.on("set-fullscreen", (_event, on) => setFull(on));

// 포스트잇 창 (x, y를 주면 그 위치에, w, h를 주면 그 크기로)
function openSticky(id, opts = {}) {
  const { x, y, w, h } = opts;
  const hasPos = x !== undefined && y !== undefined;

  // 이미 열려 있으면 그 자리로 옮기고 앞으로 가져오기
  if (stickies[id] && !stickies[id].isDestroyed()) {
    if (hasPos) stickies[id].setPosition(Math.round(x), Math.round(y));
    stickies[id].focus();
    return;
  }

  const win = new BrowserWindow({
    width: Math.round(w || 280),
    height: Math.round(h || 300),
    ...(hasPos ? { x: Math.round(x), y: Math.round(y) } : {}),
    frame: false,       // 창 테두리 없애기
    transparent: true,  // 창을 투명하게 (둥근 모서리용)
    alwaysOnTop: true,  // 항상 다른 창 위에
    skipTaskbar: true,  // 작업표시줄에 안 보이게
    webPreferences: { preload: path.join(__dirname, "preload.cjs") },
  });
  loadPage(win, { sticky: id });
  stickies[id] = win;
  win.on("closed", () => delete stickies[id]);
}

// 📌 버튼을 눌렀을 때
ipcMain.on("open-sticky", (_event, id, opts) => openSticky(String(id), opts));

// 목록에서 메모를 끌었다 놓았을 때
ipcMain.on("drag-out", (event, id) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const mouse = screen.getCursorScreenPoint(); // 지금 마우스 위치
  const b = win.getBounds();                   // 메모장 창의 위치와 크기

  const inside =
    mouse.x >= b.x && mouse.x <= b.x + b.width &&
    mouse.y >= b.y && mouse.y <= b.y + b.height;

  // 창 바깥에 놓았을 때만 포스트잇 만들기
  if (!inside) openSticky(String(id), { x: mouse.x - 20, y: mouse.y - 15 });
});

// ───────────── 📷 캡쳐 ─────────────

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 캡쳐 시작: 마우스가 있는 모니터를 찍고, 그 위에 선택 창 띄우기
let starting = false; // 화면을 찍는 중인지
async function startCapture(fromButton = false) {
  if (capWin || starting) return; // 이미 캡쳐 중이면 무시
  starting = true;
  try {
    await beginCapture(fromButton);
  } finally {
    starting = false;
  }
}

async function beginCapture(fromButton) {

  // 메모장 버튼으로 시작했으면 메모장이 사진에 안 찍히게 잠깐 숨기기
  restoreMain = fromButton && mainWin && mainWin.isVisible();
  if (restoreMain) {
    mainWin.hide();
    await wait(250);
  }

  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { width, height } = display.size;
  try {
    const sources = await desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: {
        width: Math.round(width * display.scaleFactor),
        height: Math.round(height * display.scaleFactor),
      },
    });
    const source = sources.find((s) => s.display_id === String(display.id)) || sources[0];
    screenShot = source.thumbnail.toDataURL();
  } catch (err) {
    console.log("화면을 찍지 못했어요:", err);
    return finishCapture();
  }

  capWin = new BrowserWindow({
    ...display.bounds,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    enableLargerThanScreen: true,
    alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs") },
  });
  capWin.setAlwaysOnTop(true, "screen-saver");
  loadPage(capWin, { capture: "1" });
  const thisWin = capWin;
  capWin.on("closed", () => {
    if (capWin === thisWin) {
      capWin = null;
      screenShot = null;
    }
  });
}

// 캡쳐 창 닫고, 필요하면 메모장 다시 보이기
function finishCapture(showMain = restoreMain) {
  if (capWin && !capWin.isDestroyed()) capWin.destroy();
  capWin = null;
  screenShot = null;
  if (showMain && mainWin && !mainWin.isDestroyed()) {
    if (mainWin.isMinimized()) mainWin.restore();
    mainWin.show();
    mainWin.focus();
  }
  restoreMain = false;
}

ipcMain.on("start-capture", () => startCapture(true));

// 캡쳐 창이 찍은 화면을 달라고 할 때
ipcMain.handle("get-capture-image", () => screenShot);

// 캡쳐 창이 그림을 다 그렸으면 그때 보여주기 (깜빡임 방지)
ipcMain.on("capture-ready", () => {
  if (!capWin) return;
  const d = screen.getDisplayNearestPoint(capWin.getBounds());
  capWin.setBounds(d.bounds);
  capWin.show();
  capWin.focus();
});

ipcMain.on("capture-cancel", () => finishCapture());

// 영역을 고르고 버튼을 눌렀을 때
// (클립보드 복사는 캡쳐 화면 쪽에서 이미 끝내고 와요)
ipcMain.on("capture-done", (_event, { dataUrl, action, rect }) => {
  if (!capWin) return;
  let showMain = restoreMain;
  try {
    if (action !== "copy") {
      // 그림을 파일로 저장 ("data:image/png;base64,....." 에서 쉼표 뒤가 진짜 그림 데이터)
      const file = `cap-${Date.now()}.png`;
      fs.writeFileSync(path.join(capDir(), file), Buffer.from(dataUrl.split(",")[1], "base64"));

      // 메모장에 "캡쳐 메모 만들어줘" 라고 알려주기
      const b = capWin.getBounds();
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send("capture-saved", {
          file,
          action,
          x: b.x + rect.x,
          y: b.y + rect.y - 36, // 포스트잇 윗줄(36px)만큼 위로 → 그림이 원래 자리에 딱 붙음
          w: Math.max(rect.w, 140),
          h: rect.h + 36,
        });
      }
      if (action === "memo") showMain = true;
    }
  } catch (err) {
    console.log("캡쳐 저장 중 문제가 생겼어요:", err);
  } finally {
    finishCapture(showMain); // 무슨 일이 있어도 캡쳐 화면은 꼭 닫기
  }
});

// 캡쳐 메모의 그림을 달라고 할 때 (이미지 복사 버튼용)
ipcMain.handle("read-capture", (_event, file) => {
  const p = path.join(capDir(), path.basename(file));
  if (!fs.existsSync(p)) return null;
  return "data:image/png;base64," + fs.readFileSync(p).toString("base64");
});

// 🖼 갤러리에 그림 파일 추가 (화면에서 PNG 로 바꿔서 보내줘요) → 캡쳐 폴더에 저장하고 파일 이름을 돌려줘요
let importCount = 0;
ipcMain.handle("gallery-import", (_event, dataUrl) => {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/png;base64,")) return null;
  const file = `img-${Date.now()}-${importCount++}.png`;
  fs.writeFileSync(path.join(capDir(), file), Buffer.from(dataUrl.split(",")[1], "base64"));
  return file;
});

// 캡쳐 메모를 지우면 그림 파일도 지우기
ipcMain.on("delete-capture", (_event, file) => {
  fs.rm(path.join(capDir(), path.basename(file)), { force: true }, () => {});
});

// ───────────── 🗂 아카이브 ─────────────

// 파일 이름에 폴더 경로가 섞여 들어와도 아카이브 폴더 밖으로 못 나가게
const archivePath = (key) => path.join(archiveDir(), path.basename(String(key)));

const MIME = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  gif: "image/gif", webp: "image/webp", bmp: "image/bmp", avif: "image/avif",
};

// 아카이브에 파일 저장 (화면에서 파일 내용을 보내줘요)
ipcMain.handle("archive-save", (_event, key, data) => {
  fs.writeFileSync(archivePath(key), Buffer.from(data));
  return true;
});

ipcMain.on("archive-delete", (_event, key) => {
  fs.rm(archivePath(key), { force: true }, () => {});
});

// 원래 프로그램으로 열기 (예: .sdocx → 삼성노트, .pdf → PDF 뷰어)
ipcMain.on("archive-open-external", (_event, key) => {
  const p = archivePath(key);
  if (fs.existsSync(p)) shell.openPath(p);
});

// 한 번에 하나만 실행 (두 번 실행하면 이미 열린 창을 앞으로)
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on("second-instance", () => {
  if (!mainWin || mainWin.isDestroyed()) return;
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
});

// 🌐 앱 창 안의 웹사이트 (src/shared/WebApp.jsx 의 <webview>)
// 정해 둔 사이트만 열 수 있고, 로그인은 사이트마다 따로 기억돼요 (partition "persist:...").
const WEB_SITES = /^https:\/\/([a-z0-9-]+\.)*(instagram\.com|facebook\.com|youtube\.com|google\.com|google\.co\.kr|gstatic\.com|googleusercontent\.com)(\/|$)/i;
// 일렉트론 이름을 빼고 보통 크롬처럼 보이게 (사이트가 "지원하지 않는 브라우저" 라고 막지 않게)
const CHROME_UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split(".")[0]}.0.0.0 Safari/537.36`;
// 사이트별 저장소(session) 전체를 보통 크롬처럼: 요청 머리말의 브라우저 이름까지 바꿔요.
// (유튜브 뮤직은 "Google Chrome" 이 아니면 일반 유튜브로 보내 버려요)
const chromeSessions = new WeakSet();
function fakeChrome(ses) {
  if (chromeSessions.has(ses)) return;
  chromeSessions.add(ses);
  ses.setUserAgent(CHROME_UA);
  const v = process.versions.chrome.split(".")[0];
  const brands = `"Chromium";v="${v}", "Google Chrome";v="${v}", "Not_A Brand";v="24"`;
  ses.webRequest.onBeforeSendHeaders((details, callback) => {
    const h = details.requestHeaders;
    h["User-Agent"] = CHROME_UA;
    if (h["sec-ch-ua"] || h["Sec-CH-UA"]) {
      delete h["Sec-CH-UA"];
      h["sec-ch-ua"] = brands;
    }
    callback({ requestHeaders: h });
  });
}
app.on("web-contents-created", (_event, contents) => {
  // 웹사이트 창을 붙일 때: 오르트 기능(preload)은 못 쓰게, 정해 둔 사이트만
  contents.on("will-attach-webview", (event, webPreferences, params) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    if (!WEB_SITES.test(params.src || "")) event.preventDefault();
  });
  if (contents.getType() !== "webview") return;
  contents.setUserAgent(CHROME_UA);
  fakeChrome(contents.session);
  // 새 창으로 열리는 링크: 정해 둔 사이트면 같은 창에서, 아니면 평소 브라우저로
  contents.setWindowOpenHandler(({ url }) => {
    if (WEB_SITES.test(url)) contents.loadURL(url);
    else if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
});

app.whenReady().then(() => {
  if (!gotLock) return;
  fs.mkdirSync(capDir(), { recursive: true });
  fs.mkdirSync(archiveDir(), { recursive: true });

  // archive://f/파일이름 → 아카이브 폴더의 그 파일
  protocol.handle("archive", (req) => {
    const p = archivePath(decodeURIComponent(new URL(req.url).pathname));
    if (!fs.existsSync(p)) return new Response("없는 파일이에요", { status: 404 });
    const type = MIME[path.extname(p).slice(1).toLowerCase()] || "application/octet-stream";
    return new Response(fs.readFileSync(p), { headers: { "content-type": type } });
  });

  // capture://img/cap-123.png → 캡쳐 폴더의 cap-123.png 파일
  protocol.handle("capture", (req) => {
    const name = path.basename(new URL(req.url).pathname);
    const p = path.join(capDir(), name);
    if (!fs.existsSync(p)) return new Response("없는 그림이에요", { status: 404 });
    return new Response(fs.readFileSync(p), { headers: { "content-type": "image/png" } });
  });

  createMainWindow();

  const ok = globalShortcut.register(CAPTURE_KEY, () => startCapture(false));
  if (!ok) console.log(`⚠️ ${CAPTURE_KEY} 단축키를 다른 프로그램이 쓰고 있어요. main.cjs의 CAPTURE_KEY를 바꿔주세요.`);
});

app.on("will-quit", () => globalShortcut.unregisterAll());
app.on("window-all-closed", () => app.quit());
