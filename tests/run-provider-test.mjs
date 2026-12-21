/**
 * Runs the BYOK integration test against a local OpenAI-compatible mock provider.
 * Requires the app server to be already running at BASE_URL (default http://127.0.0.1:3000).
 * The app's AI settings are restored to the demo engine afterwards.
 */
import { spawn } from "node:child_process";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const PORT = process.env.MOCK_AI_PORT || 4010;
const env = { ...process.env, BASE_URL: BASE, MOCK_AI_PORT: PORT };

const mock = spawn(process.execPath, ["tests/mock-ai-server.mjs"], { env, stdio: ["ignore", "pipe", "inherit"] });
mock.stdout.on("data", (d) => process.stdout.write(`[mock] ${d}`));

async function waitFor(url, tries = 50) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Service not ready: ${url}`);
}

let exitCode = 0;
let previousProvider = "demo";
try {
  await waitFor(`http://127.0.0.1:${PORT}/health`);
  await waitFor(`${BASE}/api/settings`);
  try {
    const current = await (await fetch(`${BASE}/api/settings`)).json();
    previousProvider = current.info.provider;
  } catch { /* defaults to demo */ }
  const saved = await fetch(`${BASE}/api/settings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", provider: "openai", baseUrl: `http://127.0.0.1:${PORT}/v1`, model: "mock-real", apiKey: "sk-mock-test-key-123456" }) });
  if (!saved.ok) throw new Error(`Unable to configure mock provider: ${await saved.text()}`);
  exitCode = await new Promise((resolve) => {
    const child = spawn(process.execPath, ["tests/real-provider-flow.mjs"], { env, stdio: "inherit" });
    child.on("exit", (code) => resolve(code ?? 1));
    child.on("error", () => resolve(1));
  });
} catch (err) {
  console.error(err);
  exitCode = 1;
} finally {
  try {
    const restore = previousProvider === "harness" ? { action: "save", provider: "harness" } : { action: "save", provider: "demo" };
    await fetch(`${BASE}/api/settings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(restore) });
  } catch { /* best effort */ }
  mock.kill();
}
process.exit(exitCode);
