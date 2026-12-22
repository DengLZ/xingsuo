// Local Aliyun DNS RPC mock for publication integration tests. Not for production use.
import http from "node:http";
let records = [];
let next = 1;
const server = http.createServer((req, res) => {
  const u = new URL(req.url || "/", "http://127.0.0.1");
  const p = Object.fromEntries(u.searchParams.entries());
  const reply = (o) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ RequestId: "mock-req", ...o })); };
  console.log("[mock-dns]", p.Action, p.DomainName || "", p.RR || "", p.Type || "", p.Value || "");
  if (p.Action === "DescribeDomainRecords") return reply({ TotalCount: records.length, DomainRecords: { Record: records } });
  if (p.Action === "AddDomainRecord") { const rec = { RecordId: `rec_mock_${next++}`, RR: p.RR, Type: p.Type, Value: p.Value, TTL: Number(p.TTL || 600) }; records.push(rec); return reply({ RecordId: rec.RecordId }); }
  if (p.Action === "UpdateDomainRecord") { const r = records.find((x) => x.RecordId === p.RecordId); if (!r) return reply({ Code: "InvalidRecordId", Message: "not found" }); r.RR = p.RR; r.Type = p.Type; r.Value = p.Value; r.TTL = Number(p.TTL || 600); return reply({ RecordId: r.RecordId }); }
  if (p.Action === "DeleteDomainRecord") { records = records.filter((x) => x.RecordId !== p.RecordId); return reply({ RecordId: p.RecordId }); }
  return reply({ Code: "UnsupportedAction", Message: "unknown" });
});
server.listen(4099, "127.0.0.1", () => console.log("[mock-dns] listening on 4099"));
