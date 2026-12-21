/**
 * Smoke test for the shared local Harness AI provider.
 * Prerequisites: the app is running (BASE_URL) and DeepSeek Harness is running with the
 * local @local/morph-ai-bridge bundle enabled. This temporarily selects the Harness provider
 * and restores the previous provider afterwards.
 */
const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const readInfo = async () => (await (await fetch(`${BASE}/api/settings`)).json()).info;
const save = (provider) => fetch(`${BASE}/api/settings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", provider }) });

const before = (await readInfo()).provider;
let exitCode = 0;
try {
  const res = await save("harness");
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "无法切换到 Harness AI");
  console.log(`✓ connected to ${body.info.engineName} (provider=${before === "harness" ? "already harness" : before} → harness)`);
  if (body.info.bridgeOnline === false) throw new Error(body.info.bridgeDetail || "Harness bridge is offline");
  const tested = await (await fetch(`${BASE}/api/settings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "test" }) })).json();
  if (!tested.ok) throw new Error(tested.message || "Harness connection test failed");
  console.log(`✓ ${tested.message} (${tested.latencyMs} ms)`);
  console.log("✓ shared Harness model answered through the app's real provider path");
} catch (err) {
  console.error("✗ " + (err instanceof Error ? err.message : String(err)));
  exitCode = 1;
} finally {
  if (before !== "harness") {
    try { await save(before); } catch { /* best effort restore */ }
  }
}
process.exit(exitCode);
