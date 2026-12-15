import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import assert from "node:assert/strict";
import { launchSettings, setLocaleTheme } from "./e2e/launch.ts";
import { _electron } from "@playwright/test";
const home = fs.mkdtempSync(path.join(os.tmpdir(), "studio-u10-")),
  out = path.join(home, "shots");
fs.mkdirSync(out, { recursive: true });
let calls = 0;
const server = http.createServer(async (req, res) => {
  if (req.method !== "POST" || !req.url.includes("chat/completions")) {
    res.writeHead(404);
    res.end();
    return;
  }
  let text = "";
  for await (const chunk of req) text += chunk;
  const data = JSON.parse(text);
  assert(
    !/Users[\\/]|AGENTS\.md|omp-studio-e2e-|user-secret-sentinel/i.test(JSON.stringify(data.messages)),
    "Unexpected context in test request",
  );
  calls++;
  console.log("loopback", calls, data.model, "tools", data.tools?.length ?? 0);
  assert.equal(data.model, "translate-demo");
  assert.equal(data.tools?.length ?? 0, 0);
  let input = data.messages.at(-1).content;
  if (Array.isArray(input))
    input = input
      .filter((v) => v.type === "text")
      .map((v) => v.text)
      .join("\n");
  let result;
  try {
    const parts = JSON.parse(input.replace(/^<system-reminder>[\s\S]*?<\/system-reminder>/, "").trim());
    console.log("lines", parts.length);
    result = JSON.stringify(
      parts.map((s) =>
        s === "Added"
          ? "Добавлено"
          : s === "Fixed"
            ? "Исправлено"
            : s.startsWith("The Advisor row")
              ? "В меню переключателей сессии появилась кнопка выбора модели-советника."
              : s.startsWith("With omp 19")
                ? "Восстановлена работа переключателей сессии, списка задач и целей в omp 19. Команда ⟦0⟧ теперь сообщает об ошибке, если указан неверный идентификатор."
                : "Тест перевода " + s,
      ),
    );
  } catch {
    console.log("Unexpected test input format");
    result = "[]";
  }
  const frame = (delta, reason = null) =>
    "data: " +
    JSON.stringify({
      id: "chatcmpl-demo",
      object: "chat.completion.chunk",
      created: 1,
      model: data.model,
      choices: [{ index: 0, delta, finish_reason: reason }],
    }) +
    "\n\n";
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  res.end(frame({ role: "assistant", content: result }) + frame({}, "stop") + "data: [DONE]\n\n");
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
server.unref();
const orig = _electron.launch.bind(_electron);
_electron.launch = (opts) => orig({ ...opts, args: ["--force-device-scale-factor=2", ...opts.args] });
const { launched, agentDir } = await launchSettings(
  { HOME: home, USERPROFILE: home, STUDIO_MODELS_DEV_URL: "http://127.0.0.1:9/api.json" },
  {
    section: "about",
    prepare: async (d) => {
      fs.writeFileSync(
        path.join(d, "models.yml"),
        "providers:\n  local-test:\n    baseUrl: http://127.0.0.1:" +
          server.address().port +
          "/v1\n    auth: none\n    api: openai-completions\n    models:\n      - id: default-demo\n        reasoning: false\n      - id: translate-demo\n        reasoning: false\n",
      );
      fs.writeFileSync(
        path.join(d, "config.yml"),
        "modelRoles:\n  default: local-test/default-demo\ngoal:\n  continuationModes:\n    - interactive\n    - rpc\nstartup:\n  setupWizard: false\n",
      );
    },
  },
);
const { page, app } = launched;
const id = (s) => page.getByTestId(s),
  wait = (ms) => page.waitForTimeout(ms),
  click = async (s) => {
    await id(s).click();
    await wait(400);
  };
const config = () => fs.readFileSync(path.join(agentDir, "config.yml"), "utf8");
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (n) => {
  await wait(230);
  await page.screenshot({ path: path.join(out, n + ".png") });
};
try {
  page.setDefaultTimeout(7500);
  const before = config();
  const cdp = await page.context().newCDPSession(page);
  const width = async (w) => {
    await page.setViewportSize({ width: w, height: 752 });
    await wait(200);
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: w,
      height: 752,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await wait(470);
    assert.equal(await page.evaluate(() => devicePixelRatio), 2);
  };
  await setLocaleTheme(page, "ru", "light");
  await click("settings-nav-about");
  await width(1280);
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.send("studio:event:ompStatus", {
      state: "ready",
      version: "19.6.1",
      path: "C:/Users/demo/AppData/Local/omp/omp.exe",
      source: { kind: "user_installed" },
    }),
  );
  await click("changelog-studio-toggle");
  await shot("original");
  await click("changelog-studio-settings");
  await id("model-option").filter({ hasText: "translate-demo" }).first().click();
  await shot("picker");
  assert.equal(await id("model-scope-roles").count(), 0);
  await click("model-use");
  assert.equal(calls, 0);
  assert.equal(config(), before);
  const translate = () => click("changelog-studio-translate");
  await translate();
  await id("translate-confirm").waitFor();
  await shot("confirm");
  await click("translate-confirm-cancel");
  assert.equal(calls, 0);
  await translate();
  await click("translate-confirm-confirm");
  await id("changelog-studio-translate").filter({ hasText: "Оригинал" }).waitFor({ timeout: 9500 });
  await shot("translated");
  assert.equal(calls, 1);
  await translate();
  await translate();
  assert.equal(calls, 1);
  await width(900);
  await shot("narrow");
  await id("changelog-omp-settings").scrollIntoViewIfNeeded();
  await shot("narrow-scroll");
  await click("changelog-omp-settings");
  await shot("picker-900");
  await click("model-close");
  await click("changelog-omp-toggle");

  await click("changelog-omp-translate");
  await id("translate-confirm").waitFor();
  await shot("confirm-900");
  await id("translate-confirm").waitFor();
  await click("translate-confirm-confirm");
  await id("changelog-omp-translate").filter({ hasText: "Оригинал" }).waitFor({ timeout: 9500 });
  assert.equal(calls, 2);
  await width(1280);
  await click("settings-nav-general");
  await click("settings-nav-about");
  await translate();
  await id("changelog-studio-translate").filter({ hasText: "Оригинал" }).waitFor();
  assert.equal(calls, 2);
  assert.equal(config(), before);
  assert.deepEqual(errors, []);
  await page.reload();
  await id("app-root").waitFor();
  await wait(640);
  if (!(await id("settings").isVisible())) await page.keyboard.press("Control+,");
  await click("settings-nav-about");
  await translate();
  await id("changelog-studio-translate").filter({ hasText: "Оригинал" }).waitFor();
  assert.equal(calls, 2);
  await setLocaleTheme(page, "en", "light");
  await wait(400);
  assert.equal(await id("changelog-studio-translate").count(), 0);
  assert.equal(calls, 2);
  console.log("PASS", calls, "screenshots", out);
} catch (e) {
  await shot("failure");
  console.log("failure", calls, errors);
  throw e;
} finally {
  await launched.close();
  server.close();
}
