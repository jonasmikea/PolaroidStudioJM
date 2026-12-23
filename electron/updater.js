"use strict";

const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const https = require("https");
const path = require("path");

const GITHUB_OWNER = "jonasmikea";
const GITHUB_REPO = "PolaroidStudioJM";
const UPDATE_JSON_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest/download/update.json`;
const RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
const RELEASES_DOWNLOAD_BASE = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest/download/`;
const RELEASES_PAGE_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;

function normalizeVersion(v) {
  return String(v || "0.0.0")
    .trim()
    .replace(/^v/i, "")
    .split("-")[0];
}

function compareSemver(a, b) {
  const pa = normalizeVersion(a)
    .split(".")
    .map((n) => Number.parseInt(n, 10) || 0);
  const pb = normalizeVersion(b)
    .split(".")
    .map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

function isUpdateAvailable(currentVersion, currentVersionCode, remote) {
  if (!remote || typeof remote !== "object") return false;
  const remoteCode = Number(remote.versionCode || 0);
  const localCode = Number(currentVersionCode || 0);
  if (remoteCode > 0 && localCode > 0 && remoteCode > localCode) {
    return true;
  }
  if (remote.versionName && compareSemver(remote.versionName, currentVersion) > 0) {
    return true;
  }
  return false;
}

function selectAssetForInstallMode(remote, isPortable) {
  const setupName = remote.setup || "PolaroidStudioJM-Setup.exe";
  const exeName = remote.exe || "PolaroidStudioJM.exe";
  const wantInstaller = !isPortable && Boolean(remote.setup || remote.setupUrl);

  if (wantInstaller) {
    return {
      fileName: setupName,
      downloadUrl: remote.setupUrl || `${RELEASES_DOWNLOAD_BASE}${encodeURIComponent(setupName)}`,
      expectedSha256: (remote.setupSha256 || "").trim().toLowerCase(),
      isInstaller: true,
    };
  }

  return {
    fileName: exeName,
    downloadUrl: remote.exeUrl || `${RELEASES_DOWNLOAD_BASE}${encodeURIComponent(exeName)}`,
    expectedSha256: (remote.sha256 || "").trim().toLowerCase(),
    isInstaller: false,
  };
}

function parseReleaseApiFallback(releaseJson) {
  if (!releaseJson || typeof releaseJson !== "object") {
    throw new Error("Resposta inválida da API de releases do GitHub.");
  }
  const versionName = normalizeVersion(releaseJson.tag_name || releaseJson.name || "");
  if (!versionName) {
    throw new Error("Versão não encontrada na release do GitHub.");
  }

  const assets = Array.isArray(releaseJson.assets) ? releaseJson.assets : [];
  const setupAsset = assets.find((a) => /setup.*\.exe$/i.test(a.name || ""));
  const exeAsset = assets.find(
    (a) => /\.exe$/i.test(a.name || "") && !/setup/i.test(a.name || "")
  );

  const rawBody = String(releaseJson.body || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.replace(/^[-*]\s+/, ""))
    .slice(0, 4)
    .join(" · ");

  return {
    versionCode: 0,
    versionName,
    exe: exeAsset ? exeAsset.name : "PolaroidStudioJM.exe",
    exeUrl: exeAsset ? exeAsset.browser_download_url : "",
    sha256: "",
    setup: setupAsset ? setupAsset.name : "PolaroidStudioJM-Setup.exe",
    setupUrl: setupAsset ? setupAsset.browser_download_url : "",
    setupSha256: "",
    mandatory: false,
    notes: rawBody.slice(0, 300),
    htmlUrl: releaseJson.html_url || RELEASES_PAGE_URL,
  };
}

function defaultFetchJson(url, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const requestUrl = (target, redirects = 0) => {
      if (redirects > 5) {
        reject(new Error("Muitos redirecionamentos ao verificar atualizações."));
        return;
      }
      const mod = target.startsWith("https:") ? https : http;
      const req = mod.get(
        target,
        {
          headers: {
            "User-Agent": "PolaroidStudioJM-Updater",
            Accept: "application/json",
            "Cache-Control": "no-cache",
          },
          timeout: timeoutMs,
        },
        (res) => {
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
            res.resume();
            const nextUrl = new URL(res.headers.location, target).toString();
            requestUrl(nextUrl, redirects + 1);
            return;
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            res.resume();
            reject(new Error(`HTTP ${res.statusCode} ao consultar ${target}`));
            return;
          }
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            try {
              const text = Buffer.concat(chunks).toString("utf8");
              resolve(JSON.parse(text));
            } catch (err) {
              reject(new Error(`JSON inválido em ${target}: ${err.message}`));
            }
          });
        }
      );
      req.on("timeout", () => {
        req.destroy(new Error("Tempo esgotado ao verificar atualizações."));
      });
      req.on("error", reject);
    };
    requestUrl(url);
  });
}

async function checkForUpdates({
  currentVersion,
  currentVersionCode = 0,
  isPortable = false,
  fetchJson = defaultFetchJson,
}) {
  let remote = null;
  let source = "update.json";

  try {
    const data = await fetchJson(UPDATE_JSON_URL);
    if (!data || !data.versionName) {
      throw new Error("update.json sem versionName.");
    }
    remote = data;
  } catch (_primaryErr) {
    source = "github-api";
    const apiData = await fetchJson(RELEASES_API_URL);
    remote = parseReleaseApiFallback(apiData);
  }

  const available = isUpdateAvailable(currentVersion, currentVersionCode, remote);
  const asset = selectAssetForInstallMode(remote, isPortable);

  return {
    available,
    currentVersion: normalizeVersion(currentVersion),
    latestVersion: normalizeVersion(remote.versionName),
    versionCode: Number(remote.versionCode || 0),
    notes: String(remote.notes || ""),
    mandatory: Boolean(remote.mandatory),
    releaseUrl: remote.htmlUrl || RELEASES_PAGE_URL,
    asset,
    source,
  };
}

function verifyFileSha256(filePath, expectedSha256) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => {
      const actual = hash.digest("hex").toLowerCase();
      const expected = String(expectedSha256 || "").trim().toLowerCase();
      resolve({
        valid: !expected || actual === expected,
        actual,
        expected,
      });
    });
  });
}

function downloadAndVerifyUpdate({
  downloadUrl,
  fileName,
  expectedSha256 = "",
  destDir,
  onProgress,
}) {
  return new Promise((resolve, reject) => {
    if (!downloadUrl || !downloadUrl.startsWith("https://")) {
      reject(new Error("URL de download inválida (somente HTTPS permitido)."));
      return;
    }

    fs.mkdirSync(destDir, { recursive: true });
    const safeFileName = path.basename(fileName || "PolaroidStudioJM-Setup.exe");
    const destPath = path.join(destDir, safeFileName);
    const tmpPath = `${destPath}.download`;

    const doDownload = (targetUrl, redirects = 0) => {
      if (redirects > 6) {
        reject(new Error("Muitos redirecionamentos durante o download."));
        return;
      }
      const req = https.get(
        targetUrl,
        {
          headers: {
            "User-Agent": "PolaroidStudioJM-Updater",
          },
          timeout: 60000,
        },
        (res) => {
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
            res.resume();
            const nextUrl = new URL(res.headers.location, targetUrl).toString();
            doDownload(nextUrl, redirects + 1);
            return;
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            res.resume();
            reject(new Error(`Erro HTTP ${res.statusCode} ao baixar atualização.`));
            return;
          }

          const totalBytes = Number(res.headers["content-length"] || 0);
          let receivedBytes = 0;
          const out = fs.createWriteStream(tmpPath);

          res.on("data", (chunk) => {
            receivedBytes += chunk.length;
            if (typeof onProgress === "function") {
              const percent =
                totalBytes > 0
                  ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100))
                  : null;
              onProgress({ receivedBytes, totalBytes, percent });
            }
          });

          res.pipe(out);

          out.on("finish", async () => {
            out.close(async () => {
              try {
                const check = await verifyFileSha256(tmpPath, expectedSha256);
                if (!check.valid) {
                  fs.rmSync(tmpPath, { force: true });
                  reject(
                    new Error(
                      `Falha na verificação SHA-256! Esperado: ${check.expected}, obtido: ${check.actual}`
                    )
                  );
                  return;
                }
                if (fs.existsSync(destPath)) {
                  fs.rmSync(destPath, { force: true });
                }
                fs.renameSync(tmpPath, destPath);
                resolve({ filePath: destPath, sha256: check.actual });
              } catch (err) {
                fs.rmSync(tmpPath, { force: true });
                reject(err);
              }
            });
          });

          out.on("error", (err) => {
            fs.rmSync(tmpPath, { force: true });
            reject(err);
          });
        }
      );

      req.on("timeout", () => {
        req.destroy(new Error("Tempo esgotado durante o download da atualização."));
      });
      req.on("error", (err) => {
        fs.rmSync(tmpPath, { force: true });
        reject(err);
      });
    };

    doDownload(downloadUrl);
  });
}

module.exports = {
  GITHUB_OWNER,
  GITHUB_REPO,
  UPDATE_JSON_URL,
  RELEASES_API_URL,
  RELEASES_PAGE_URL,
  normalizeVersion,
  compareSemver,
  isUpdateAvailable,
  selectAssetForInstallMode,
  parseReleaseApiFallback,
  checkForUpdates,
  verifyFileSha256,
  downloadAndVerifyUpdate,
};
