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

// =========================================================================
// CUSTOM FONTS STORAGE (userData/custom-fonts)
// =========================================================================

const ALLOWED_FONT_EXTS = new Set([".ttf", ".otf", ".woff", ".woff2"]);

function getCustomFontsDir() {
  const dir = path.join(app.getPath("userData"), "custom-fonts");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function readCustomFontRecord(dir, fileName) {
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_FONT_EXTS.has(ext)) return null;
  const fullPath = path.join(dir, fileName);
  if (!fs.existsSync(fullPath)) return null;
  const base = path.basename(fileName, ext);
  const cleanLabel = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim() || "Fonte Personalizada";
  const dataBase64 = fs.readFileSync(fullPath).toString("base64");
  return {
    id: `custom:${fileName}`,
    fileName,
    label: cleanLabel,
    family: `CustomFont_${base.replace(/[^a-zA-Z0-9]/g, "_")}`,
    ext,
    dataBase64,
  };
}

ipcMain.handle("fonts:listCustom", async () => {
  try {
    const dir = getCustomFontsDir();
    const files = fs.readdirSync(dir);
    const fonts = files
      .map((f) => readCustomFontRecord(dir, f))
      .filter(Boolean);
    return { ok: true, fonts };
  } catch (err) {
    return { ok: false, fonts: [], error: err && err.message ? err.message : "Erro ao listar fontes." };
  }
});

ipcMain.handle("fonts:importCustom", async () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { ok: false, canceled: true, fonts: [] };
  }

  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: "Importar Fonte Personalizada (.ttf, .otf, .woff, .woff2)",
    properties: ["openFile", "multiSelections"],
    filters: [
      { name: "Arquivos de Fonte", extensions: ["ttf", "otf", "woff", "woff2"] },
    ],
  });

  if (canceled || !filePaths || filePaths.length === 0) {
    return { ok: false, canceled: true, fonts: [] };
  }

  const dir = getCustomFontsDir();
  const imported = [];

  for (const srcPath of filePaths) {
    const ext = path.extname(srcPath).toLowerCase();
    if (!ALLOWED_FONT_EXTS.has(ext)) continue;
    const safeFileName = path.basename(srcPath).replace(/[^\w.\-() ]+/g, "_");
    const destPath = path.join(dir, safeFileName);
    fs.copyFileSync(srcPath, destPath);
    const record = readCustomFontRecord(dir, safeFileName);
    if (record) imported.push(record);
  }

  return { ok: true, fonts: imported };
});

ipcMain.handle("fonts:deleteCustom", async (_event, { fileName }) => {
  try {
    const dir = getCustomFontsDir();
    const safeName = path.basename(String(fileName || ""));
    const target = path.join(dir, safeName);
    if (safeName && fs.existsSync(target)) {
      fs.rmSync(target, { force: true });
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : "Erro ao remover fonte." };
  }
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
