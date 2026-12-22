/**
 * Minimal Alibaba Cloud DNS (Alidns) RPC client for the 2015-01-09 API.
 * No SDK dependency: requests use the documented HMAC-SHA1 RPC signature.
 * Docs: https://help.aliyun.com/zh/dns/api-alidns-2015-01-09-adddomainrecord
 */
import crypto from "node:crypto";

export interface AliyunDnsCredentials {
  accessKeyId: string;
  accessKeySecret: string;
}

export class AliyunDnsError extends Error {
  code: string;
  status?: number;
  constructor(message: string, code = "AliyunDnsError", status?: number) {
    super(message);
    this.name = "AliyunDnsError";
    this.code = code;
    this.status = status;
  }
}

interface AliyunResponse {
  Code?: string;
  Message?: string;
  RequestId?: string;
  [key: string]: unknown;
}

interface DomainRecord {
  RecordId?: string;
  RR?: string;
  Type?: string;
  Value?: string;
  TTL?: number;
}

function endpoint(): string {
  const raw = (process.env.ALIYUN_DNS_ENDPOINT || "https://alidns.aliyuncs.com/").trim();
  return raw.endsWith("/") ? raw : `${raw}/`;
}

/** Alibaba Cloud RPC percent-encoding (RFC 3986 except spaces as %20). */
export function percentEncode(value: string): string {
  return encodeURIComponent(String(value))
    .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%7E/g, "~");
}

export function signedQuery(params: Record<string, string>, creds: AliyunDnsCredentials, nonce?: string, timestamp?: string): string {
  const all: Record<string, string> = {
    ...params,
    Format: "JSON",
    Version: "2015-01-09",
    AccessKeyId: creds.accessKeyId,
    SignatureMethod: "HMAC-SHA1",
    SignatureVersion: "1.0",
    SignatureNonce: nonce || crypto.randomUUID(),
    Timestamp: timestamp || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
  const canonical = Object.keys(all)
    .sort()
    .map((key) => `${percentEncode(key)}=${percentEncode(all[key])}`)
    .join("&");
  const stringToSign = `GET&${percentEncode("/")}&${percentEncode(canonical)}`;
  const signature = crypto.createHmac("sha1", `${creds.accessKeySecret}&`).update(stringToSign).digest("base64");
  return `${canonical}&Signature=${percentEncode(signature)}`;
}

function friendlyAliyunError(code: string, message: string): string {
  if (/InvalidAccessKeyId/i.test(code)) return "阿里云 AccessKey ID 无效，请检查后重试。";
  if (/SignatureDoesNotMatch/i.test(code)) return "阿里云 AccessKey Secret 不正确，或服务器时间偏差过大。";
  if (/Forbidden|NoPermission|Ram/i.test(code)) return "这个 AccessKey 没有管理该域名解析的权限，请给对应 RAM 用户授予 AliyunDNSFullAccess。";
  if (/InvalidDomainName|DomainNameNotFound|DomainNotExist/i.test(code)) return "阿里云账号中找不到这个域名，请确认域名在 `ihaveagoodidea.vip` 这个账号下，或检查主域名配置。";
  if (/InvalidTimeStamp|TimeStamp/i.test(code)) return "服务器时间与阿里云要求偏差过大，请校准服务器时间后重试。";
  return `阿里云 DNS 返回错误${code ? `（${code}）` : ""}：${message || "请稍后重试"}`;
}

async function callAliyun(action: string, params: Record<string, string>, creds: AliyunDnsCredentials): Promise<AliyunResponse> {
  if (!creds.accessKeyId || !creds.accessKeySecret) throw new AliyunDnsError("尚未配置阿里云 DNS AccessKey。", "AliyunDnsNotConfigured");
  const query = signedQuery({ Action: action, ...params }, creds);
  let res: Response;
  try {
    res = await fetch(`${endpoint()}?${query}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "网络错误";
    throw new AliyunDnsError(`无法连接阿里云 DNS 服务：${msg}`, "AliyunDnsNetworkError");
  }
  let data: AliyunResponse;
  try {
    data = (await res.json()) as AliyunResponse;
  } catch {
    throw new AliyunDnsError(`阿里云 DNS 返回了无法解析的响应（HTTP ${res.status}）`, "AliyunDnsBadResponse", res.status);
  }
  if (!res.ok || data.Code) {
    const code = String(data.Code || `HTTP_${res.status}`);
    const message = String(data.Message || data.error || `HTTP ${res.status}`);
    throw new AliyunDnsError(friendlyAliyunError(code, message), code, res.status);
  }
  return data;
}

/** Verify that the key can list DNS records for the configured zone. */
export async function verifyAliyunAccess(creds: AliyunDnsCredentials, domainName: string): Promise<{ ok: true; requestId: string }> {
  const data = await callAliyun("DescribeDomainRecords", { DomainName: domainName, PageNumber: "1", PageSize: "1" }, creds);
  return { ok: true, requestId: String(data.RequestId || "") };
}

/** List CNAME records whose RR exactly equals the supplied label (follows pagination until found). */
export async function findCnameRecords(creds: AliyunDnsCredentials, domainName: string, rr: string): Promise<DomainRecord[]> {
  const found: DomainRecord[] = [];
  let page = 1;
  let total = 0;
  for (;;) {
    const data = await callAliyun(
      "DescribeDomainRecords",
      { DomainName: domainName, RRKeyWord: rr, SearchMode: "EXACT", Type: "CNAME", PageNumber: String(page), PageSize: "100" },
      creds,
    );
    const payload = (data.DomainRecords || {}) as { Record?: DomainRecord[] };
    const records = Array.isArray(payload.Record) ? payload.Record : [];
    total = Number(data.TotalCount || records.length);
    for (const record of records) {
      if (String(record.RR || "").toLowerCase() === rr.toLowerCase()) found.push(record);
    }
    if (found.length || page * 100 >= total || records.length === 0) break;
    page += 1;
    if (page > 20) break;
  }
  return found;
}

export interface EnsureCnameInput {
  domainName: string;
  rr: string;
  value: string;
  ttl?: number;
}

/** Idempotently create or update a CNAME record for a demo subdomain. */
export async function ensureAliyunCname(
  creds: AliyunDnsCredentials,
  input: EnsureCnameInput,
): Promise<{ action: "created" | "updated" | "unchanged"; recordId: string; value: string; rr: string }> {
  const rr = input.rr.toLowerCase();
  const value = input.value.replace(/\.+$/, "").toLowerCase();
  const ttl = Math.max(600, Math.min(86400, input.ttl ?? 600));
  const records = await findCnameRecords(creds, input.domainName, rr);
  const existing = records[0];
  if (existing) {
    const sameValue = String(existing.Value || "").replace(/\.+$/, "").toLowerCase() === value;
    if (sameValue) return { action: "unchanged", recordId: String(existing.RecordId || ""), value, rr };
    if (!existing.RecordId) throw new AliyunDnsError("阿里云返回的解析记录缺少 RecordId，无法更新。", "AliyunDnsBadResponse");
    await callAliyun("UpdateDomainRecord", { RecordId: String(existing.RecordId), RR: rr, Type: "CNAME", Value: value, TTL: String(ttl) }, creds);
    return { action: "updated", recordId: String(existing.RecordId), value, rr };
  }
  const created = await callAliyun("AddDomainRecord", { DomainName: input.domainName, RR: rr, Type: "CNAME", Value: value, TTL: String(ttl) }, creds);
  return { action: "created", recordId: String(created.RecordId || ""), value, rr };
}

/** Remove a previously created DNS record (best-effort cleanup when deleting a project). */
export async function deleteAliyunRecord(creds: AliyunDnsCredentials, recordId: string): Promise<void> {
  await callAliyun("DeleteDomainRecord", { RecordId: recordId }, creds);
}

/** Resolve the public hostname locally and compare with the expected CNAME target. */
export async function checkPublicCname(host: string, expected: string): Promise<{ ready: boolean; records: string[]; error?: string }> {
  const dns = await import("node:dns/promises");
  try {
    const records = await Promise.race([
      dns.resolveCname(host),
      new Promise<string[]>((_, reject) => setTimeout(() => reject(new Error("DNS lookup timeout")), 4000)),
    ]);
    const clean = records.map((r) => r.replace(/\.+$/, "").toLowerCase());
    const wanted = expected.replace(/\.+$/, "").toLowerCase();
    return { ready: clean.includes(wanted), records: clean };
  } catch (err) {
    const code = (err as { code?: string } | undefined)?.code;
    return { ready: false, records: [], error: code === "ENOTFOUND" || code === "ENODATA" ? "CNAME 尚未在公共 DNS 生效，通常需要几分钟。" : err instanceof Error ? err.message : "DNS 查询失败" };
  }
}

export function maskAccessKeyId(id: string): string {
  if (!id) return "";
  if (id.length <= 8) return "••••••••";
  return `${id.slice(0, 4)}••••••${id.slice(-4)}`;
}
