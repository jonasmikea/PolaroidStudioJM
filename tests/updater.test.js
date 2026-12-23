"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const {
  UPDATE_JSON_URL,
  RELEASES_API_URL,
  compareSemver,
  isUpdateAvailable,
  selectAssetForInstallMode,
  parseReleaseApiFallback,
  checkForUpdates,
  verifyFileSha256,
} = require("../electron/updater");

test("compareSemver compara versões semânticas corretamente", () => {
  assert.equal(compareSemver("1.0.0", "1.0.0"), 0);
  assert.equal(compareSemver("v1.0.1", "1.0.0"), 1);
  assert.equal(compareSemver("1.0.0", "1.1.0"), -1);
  assert.equal(compareSemver("2.0.0", "1.9.9"), 1);
  assert.equal(compareSemver("1.2.3", "1.2.10"), -1);
});

test("isUpdateAvailable detecta versão nova por versionCode ou semver", () => {
  assert.equal(
    isUpdateAvailable("1.0.0", 1, { versionName: "1.0.0", versionCode: 1 }),
    false
  );
  assert.equal(
    isUpdateAvailable("1.0.0", 1, { versionName: "1.0.0", versionCode: 2 }),
    true
  );
  assert.equal(
    isUpdateAvailable("1.0.0", 1, { versionName: "1.0.1", versionCode: 1 }),
    true
  );
  assert.equal(
    isUpdateAvailable("1.2.0", 3, { versionName: "1.1.9", versionCode: 2 }),
    false
  );
});

test("selectAssetForInstallMode escolhe Setup para instalado e exe para portátil", () => {
  const remote = {
    exe: "PolaroidStudioJM.exe",
    sha256: "aaa111",
    setup: "PolaroidStudioJM-Setup.exe",
    setupSha256: "bbb222",
  };

  const installedAsset = selectAssetForInstallMode(remote, false);
  assert.equal(installedAsset.isInstaller, true);
  assert.equal(installedAsset.fileName, "PolaroidStudioJM-Setup.exe");
  assert.equal(installedAsset.expectedSha256, "bbb222");

  const portableAsset = selectAssetForInstallMode(remote, true);
  assert.equal(portableAsset.isInstaller, false);
  assert.equal(portableAsset.fileName, "PolaroidStudioJM.exe");
  assert.equal(portableAsset.expectedSha256, "aaa111");
});

test("checkForUpdates usa update.json primário e faz fallback para GitHub API", async () => {
  const seenUrls = [];
  const resPrimary = await checkForUpdates({
    currentVersion: "1.0.0",
    currentVersionCode: 1,
    isPortable: false,
    fetchJson: async (url) => {
      seenUrls.push(url);
      return {
        versionCode: 2,
        versionName: "1.1.0",
        exe: "PolaroidStudioJM.exe",
        sha256: "abc",
        setup: "PolaroidStudioJM-Setup.exe",
        setupSha256: "def",
        notes: "Novos filtros analógicos.",
      };
    },
  });

  assert.equal(seenUrls[0], UPDATE_JSON_URL);
  assert.equal(resPrimary.source, "update.json");
  assert.equal(resPrimary.available, true);
  assert.equal(resPrimary.latestVersion, "1.1.0");
  assert.equal(resPrimary.asset.isInstaller, true);

  const fallbackUrls = [];
  const resFallback = await checkForUpdates({
    currentVersion: "1.0.0",
    currentVersionCode: 1,
    isPortable: true,
    fetchJson: async (url) => {
      fallbackUrls.push(url);
      if (url === UPDATE_JSON_URL) {
        throw new Error("HTTP 404");
      }
      return {
        tag_name: "v1.2.0",
        html_url: "https://github.com/jonasmikea/PolaroidStudioJM/releases/tag/v1.2.0",
        body: "# v1.2.0\n- Exportação mais rápida",
        assets: [
          {
            name: "PolaroidStudioJM-Setup.exe",
            browser_download_url: "https://example.com/Setup.exe",
          },
          {
            name: "PolaroidStudioJM.exe",
            browser_download_url: "https://example.com/Portable.exe",
          },
        ],
      };
    },
  });

  assert.deepEqual(fallbackUrls, [UPDATE_JSON_URL, RELEASES_API_URL]);
  assert.equal(resFallback.source, "github-api");
  assert.equal(resFallback.available, true);
  assert.equal(resFallback.latestVersion, "1.2.0");
  assert.equal(resFallback.asset.downloadUrl, "https://example.com/Portable.exe");
});

test("parseReleaseApiFallback extrai assets e notas corretamente", () => {
  const parsed = parseReleaseApiFallback({
    tag_name: "v1.0.0",
    body: "# PolaroidStudioJM v1.0.0\n- Primeira versão\n- Suporte 3x4",
    assets: [
      {
        name: "PolaroidStudioJM-Setup.exe",
        browser_download_url: "https://example.com/PolaroidStudioJM-Setup.exe",
      },
    ],
  });
  assert.equal(parsed.versionName, "1.0.0");
  assert.match(parsed.notes, /Primeira versão/);
  assert.equal(parsed.setupUrl, "https://example.com/PolaroidStudioJM-Setup.exe");
});

test("verifyFileSha256 valida hash corretamente", async () => {
  const tmpFile = path.join(os.tmpdir(), `polaroid-sha-test-${Date.now()}.bin`);
  const content = Buffer.from("PolaroidStudioJM-test-payload");
  fs.writeFileSync(tmpFile, content);
  const expected = crypto.createHash("sha256").update(content).digest("hex");

  try {
    const ok = await verifyFileSha256(tmpFile, expected);
    assert.equal(ok.valid, true);
    assert.equal(ok.actual, expected);

    const bad = await verifyFileSha256(tmpFile, "0".repeat(64));
    assert.equal(bad.valid, false);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});
