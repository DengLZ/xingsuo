/**
 * Verifies the Aliyun DNS RPC signing, CNAME upsert/idempotency against a local mock server.
 * Run: pnpm test:dns
 */
import http from "node:http";
import crypto from "node:crypto";
import { ensureAliyunCname, percentEncode, verifyAliyunAccess } from "../src/lib/aliyun-dns";
async function main() {
  const accessKeyId = "LTAI5tTestAccessKeyId";
  const accessKeySecret = "mock-secret-for-signature-test-123456";
  const calls: Array<{ action: string; params: Record<string, string> }> = [];
  let records: Array<{ RecordId: string; RR: string; Type: string; Value: string; TTL: number }> = [];
  let addCount = 0;

  function assert(cond: unknown, message: string): asserts cond { if (!cond) throw new Error(message); }

  const server = http.createServer((req, res) => {
    const u = new URL(req.url || "/", "http://127.0.0.1");
    const p = Object.fromEntries(u.searchParams.entries());
    const signature = p.Signature;
    const unsigned: Record<string, string> = {};
    for (const [k, v] of Object.entries(p)) if (k !== "Signature") unsigned[k] = v;
    const canonical = Object.keys(unsigned).sort().map((k) => `${percentEncode(k)}=${percentEncode(unsigned[k])}`).join("&");
    const expected = crypto.createHmac("sha1", `${accessKeySecret}&`).update(`GET&${percentEncode("/")}&${percentEncode(canonical)}`).digest("base64");
    const reply = (body: unknown) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    if (p.AccessKeyId !== accessKeyId || signature !== expected) return reply({ Code: "SignatureDoesNotMatch", Message: "bad signature", RequestId: "mock" });
    calls.push({ action: p.Action, params: p });
    if (p.Action === "DescribeDomainRecords") return reply({ RequestId: "r", TotalCount: records.length, DomainRecords: { Record: records } });
    if (p.Action === "AddDomainRecord") {
      addCount += 1;
      const rec = { RecordId: "rec_mock_1", RR: p.RR, Type: p.Type, Value: p.Value, TTL: Number(p.TTL || 600) };
      records.push(rec);
      return reply({ RequestId: "r", RecordId: rec.RecordId });
    }
    if (p.Action === "UpdateDomainRecord") {
      const rec = records.find((r) => r.RecordId === p.RecordId);
      if (!rec) return reply({ Code: "InvalidRecordId", Message: "not found" });
      rec.RR = p.RR; rec.Type = p.Type; rec.Value = p.Value; rec.TTL = Number(p.TTL || 600);
      return reply({ RequestId: "r", RecordId: rec.RecordId });
    }
    return reply({ Code: "UnsupportedAction", Message: p.Action });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as { port: number }).port;
  process.env.ALIYUN_DNS_ENDPOINT = `http://127.0.0.1:${port}/`;
  const creds = { accessKeyId, accessKeySecret };
  try {
    const verified = await verifyAliyunAccess(creds, "ihaveagoodidea.vip");
    assert(verified.ok, "verify access should succeed");
    const created = await ensureAliyunCname(creds, { domainName: "ihaveagoodidea.vip", rr: "ab12cd34ef-demo", value: "xingsuo.ihaveagoodidea.vip." });
    assert(created.action === "created" && created.recordId === "rec_mock_1", "first ensure should create a record");
    assert(addCount === 1 && String(records[0].Value) === "xingsuo.ihaveagoodidea.vip", "Value should be normalized with trailing dot removed");
    const unchanged = await ensureAliyunCname(creds, { domainName: "ihaveagoodidea.vip", rr: "ab12cd34ef-demo", value: "xingsuo.ihaveagoodidea.vip" });
    assert(unchanged.action === "unchanged" && addCount === 1, "second ensure must be idempotent");
    const updated = await ensureAliyunCname(creds, { domainName: "ihaveagoodidea.vip", rr: "ab12cd34ef-demo", value: "preview.ihaveagoodidea.vip" });
    assert(updated.action === "updated" && String(records[0].Value) === "preview.ihaveagoodidea.vip", "target change should update existing record");
    assert(calls.some((c) => c.params.RRKeyWord === "ab12cd34ef-demo" && c.params.SearchMode === "EXACT" && c.params.Type === "CNAME"), "lookup must filter exact RR and CNAME type");
    assert(calls.every((c) => typeof c.params.SignatureNonce === "string" && c.params.Format === "JSON" && c.params.Version === "2015-01-09"), "signed RPC params must be present");
    console.log("✓ Aliyun DNS signing / create / idempotent / update passed", { apiCalls: calls.length, addCount, finalValue: records[0].Value });
  } finally {
    server.close();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
