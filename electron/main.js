"use strict";

const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const fs = require("fs");
const os = require("os");
const path = require("path");
const pkg = require("../package.json");
const {
  checkForUpdates,
  downloadAndVerifyUpdate,
  RELEASES_PAGE_URL,
} = require("./updater");

const APP_VERSION = pkg.version || "1.0.0";
const APP_VERSION_CODE = Number(pkg.versionCode || 1);
const IS_PORTABLE = Boolean(process.env.PORTABLE_EXECUTABLE_DIR);

let mainWindow = null;

function createWindow() {
  const iconPath = path.join(__dirname, "..", "assets", "icon.ico");
  mainWindow = new BrowserWindow({
    width: 1340,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: `PolaroidStudioJM v${APP_VERSION}`,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    backgroundColor: "#FAF7F2",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("did-finish-load", () => {
    // Verificação silenciosa de atualização logo após abrir o programa
    setTimeout(async () => {
      try {
        const result = await checkForUpdates({
          currentVersion: APP_VERSION,
          currentVersionCode: APP_VERSION_CODE,
          isPortable: IS_PORTABLE,
        });
        if (result.available && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("update:available", result);
        }
      } catch (_err) {
        // Silencioso quando offline ou sem release publicada ainda
      }
    }, 3000);
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// =========================================================================
// IPC HANDLERS
// =========================================================================

ipcMain.handle("app:getInfo", () => ({
  name: pkg.productName || "PolaroidStudioJM",
  version: APP_VERSION,
  versionCode: APP_VERSION_CODE,
  isPortable: IS_PORTABLE,
  releasesUrl: RELEASES_PAGE_URL,
}));

ipcMain.handle("app:openExternal", async (_event, { url }) => {
  if (typeof url === "string" && /^https:\/\//i.test(url)) {
    await shell.openExternal(url);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle("pdf:saveA4", async (_event, { suggestedName }) => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { ok: false, canceled: true };
  }

  const defaultName =
    (suggestedName && String(suggestedName).trim()) ||
    "PolaroidStudioJM-Folha-A4.pdf";

  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: "Salvar Folha A4 em PDF (Medidas Exatas)",
    defaultPath: path.join(app.getPath("documents"), defaultName),
    filters: [{ name: "Documento PDF", extensions: ["pdf"] }],
  });

  if (canceled || !filePath) {
    return { ok: false, canceled: true };
  }

  const pdfBuffer = await mainWindow.webContents.printToPDF({
    pageSize: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    margins: {
      marginType: "none",
    },
  });

  fs.writeFileSync(filePath, pdfBuffer);
  return { ok: true, filePath };
});

ipcMain.handle("pdf:openFile", async (_event, { filePath }) => {
  if (typeof filePath === "string" && fs.existsSync(filePath)) {
    await shell.openPath(filePath);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle("app:checkUpdate", async () => {
  try {
    const result = await checkForUpdates({
      currentVersion: APP_VERSION,
      currentVersionCode: APP_VERSION_CODE,
      isPortable: IS_PORTABLE,
    });
    return { ok: true, ...result };
  } catch (err) {
    return {
      ok: false,
      error: err && err.message ? err.message : "Falha ao verificar atualizações.",
    };
  }
});

ipcMain.handle("app:downloadAndInstallUpdate", async (_event, updateInfo) => {
  try {
    if (!updateInfo || !updateInfo.asset || !updateInfo.asset.downloadUrl) {
      throw new Error("Informações da atualização incompletas.");
    }

    const updateDir = path.join(os.tmpdir(), "PolaroidStudioJM-Updates");
    const { filePath, sha256 } = await downloadAndVerifyUpdate({
      downloadUrl: updateInfo.asset.downloadUrl,
      fileName: updateInfo.asset.fileName,
      expectedSha256: updateInfo.asset.expectedSha256,
      destDir: updateDir,
      onProgress: (progress) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("update:progress", progress);
        }
      },
    });

    if (updateInfo.asset.isInstaller) {
      const openErr = await shell.openPath(filePath);
      if (openErr) {
        throw new Error(`Não foi possível abrir o instalador: ${openErr}`);
      }
      setTimeout(() => {
        app.quit();
      }, 800);
      return {
        ok: true,
        mode: "installer",
        filePath,
        sha256,
      };
    }

    shell.showItemInFolder(filePath);
    return {
      ok: true,
      mode: "portable",
      filePath,
      sha256,
    };
  } catch (err) {
    return {
      ok: false,
      error: err && err.message ? err.message : "Falha ao baixar atualização.",
    };
  }
});

// =========================================================================
// APP LIFECYCLE
// =========================================================================

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
