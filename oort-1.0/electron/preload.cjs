const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  // 창 버튼 (닫기 "close", 최소화 "minimize", 최대화 "maximize")
  winControl: (action) => ipcRenderer.send("win-control", action),
  onMaximized: (callback) => {
    const handler = (_event, maxed) => callback(maxed);
    ipcRenderer.on("win-maximized", handler);
    return () => ipcRenderer.removeListener("win-maximized", handler);
  },

  // 포스트잇
  openSticky: (id, opts) => ipcRenderer.send("open-sticky", id, opts),
  dragOut: (id) => ipcRenderer.send("drag-out", id),

  // 📷 캡쳐
  startCapture: () => ipcRenderer.send("start-capture"),
  getCaptureImage: () => ipcRenderer.invoke("get-capture-image"),
  captureReady: () => ipcRenderer.send("capture-ready"),
  captureDone: (data) => ipcRenderer.send("capture-done", data),
  captureCancel: () => ipcRenderer.send("capture-cancel"),
  readCapture: (file) => ipcRenderer.invoke("read-capture", file),
  deleteCapture: (file) => ipcRenderer.send("delete-capture", file),

  // 🗂 아카이브 (파일 저장, 지우기, 원래 프로그램으로 열기)
  archiveSave: (key, data) => ipcRenderer.invoke("archive-save", key, data),
  archiveDelete: (key) => ipcRenderer.send("archive-delete", key),
  archiveOpenExternal: (key) => ipcRenderer.send("archive-open-external", key),

  // 캡쳐가 저장되면 메모장에 알려주기 (그만 듣기 함수를 돌려줘요)
  onCaptureSaved: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("capture-saved", handler);
    return () => ipcRenderer.removeListener("capture-saved", handler);
  },
});
