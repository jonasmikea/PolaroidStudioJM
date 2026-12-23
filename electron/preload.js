"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("polaroidDesktop", {
  isDesktop: true,
  getAppInfo: () => ipcRenderer.invoke("app:getInfo"),
  saveA4Pdf: (suggestedName) => ipcRenderer.invoke("pdf:saveA4", { suggestedName }),
  openFile: (filePath) => ipcRenderer.invoke("pdf:openFile", { filePath }),
  checkForUpdates: () => ipcRenderer.invoke("app:checkUpdate"),
  downloadAndInstallUpdate: (updateInfo) =>
    ipcRenderer.invoke("app:downloadAndInstallUpdate", updateInfo),
  openExternal: (url) => ipcRenderer.invoke("app:openExternal", { url }),
  listCustomFonts: () => ipcRenderer.invoke("fonts:listCustom"),
  importCustomFonts: () => ipcRenderer.invoke("fonts:importCustom"),
  deleteCustomFont: (fileName) =>
    ipcRenderer.invoke("fonts:deleteCustom", { fileName }),
  onUpdateAvailable: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("update:available", handler);
    return () => ipcRenderer.removeListener("update:available", handler);
  },
  onUpdateProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("update:progress", handler);
    return () => ipcRenderer.removeListener("update:progress", handler);
  },
});
