import { NextRequest, NextResponse } from "next/server";
import { addEvent, getProject, getRevision, getSetting, setSetting } from "@/lib/store";
import { decryptApiKey, encryptApiKey } from "@/lib/ai/config";
import {
  AliyunDnsError, checkPublicCname, deleteAliyunRecord, ensureAliyunCname, maskAccessKeyId, verifyAliyunAccess, type AliyunDnsCredentials,
} from "@/lib/aliyun-dns";
import {
  deletePublication, getCnameTarget, getOrCreatePublication, getPlatformHost, getPublicBaseDomain, getPublicScheme, getPublication,
  publicUrl, recordRr, updatePublication,
} from "@/lib/publication";
import type { Publication } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AK_ID = "aliyun_access_key_id";
const AK_SECRET = "aliyun_access_key_secret_enc";

function dbCredentials(): { accessKeyId: string; accessKeySecret: string } | null {
  const id = getSetting(AK_ID) || "";
  const secret = decryptApiKey(getSetting(AK_SECRET));
  return id && secret ? { accessKeyId: id, accessKeySecret: secret } : null;
}

function envCredentials(): { accessKeyId: string; accessKeySecret: string } | null {
  const id = process.env.ALIYUN_ACCESS_KEY_ID || "";
  const secret = process.env.ALIYUN_ACCESS_KEY_SECRET || "";
  return id && secret ? { accessKeyId: id, accessKeySecret: secret } : null;
}

function activeCredentials(): { creds: AliyunDnsCredentials; source: "database" | "env" } | null {
  const db = dbCredentials();
  if (db) return { creds: db, source: "database" };
  const env = envCredentials();
  if (env) return { creds: env, source: "env" };
  return null;
}

function pubView(pub: Publication | null) {
  return pub ? { ...pub, url: publicUrl(pub.host), rr: recordRr(pub) } : null;
}

function settingsPayload(projectId?: string | null) {
  const active = activeCredentials();
  const dbId = getSetting(AK_ID) || "";
  const id = active?.creds.accessKeyId || dbId || envCredentials()?.accessKeyId || "";
  const source = active?.source || (dbId ? "incomplete" : "none");
  const publication = projectId ? getPublication(projectId) : null;
  return {
    domain: {
      baseDomain: getPublicBaseDomain(),
      platformHost: getPlatformHost(),
      cnameTarget: getCnameTarget(),
      scheme: getPublicScheme(),
    },
    credentials: {
      accessKeyIdMasked: maskAccessKeyId(id),
      hasSecret: !!active?.creds.accessKeySecret,
      configured: !!active,
      source,
    },
    publication: pubView(publication),
  };
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export async function GET(req: NextRequest) {
  try {
    const projectId = req.nextUrl.searchParams.get("projectId");
    return NextResponse.json(settingsPayload(projectId));
  } catch (err) {
    console.error("[api/publications] GET failed", err);
    return NextResponse.json({ error: "读取公网发布配置失败。" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }
  const action = typeof body.action === "string" ? body.action : "";
  const projectId = typeof body.projectId === "string" ? body.projectId : "";
  try {
    if (action === "save_aliyun") {
      const idInput = typeof body.accessKeyId === "string" ? body.accessKeyId.trim() : "";
      const secretInput = typeof body.accessKeySecret === "string" ? body.accessKeySecret.trim() : "";
      const existing = activeCredentials()?.creds ?? null;
      const accessKeyId = idInput || existing?.accessKeyId || "";
      const accessKeySecret = secretInput || existing?.accessKeySecret || "";
      if (!/^[A-Za-z0-9._-]{8,80}$/.test(accessKeyId)) {
        return NextResponse.json({ error: "请填写有效的阿里云 AccessKey ID。" }, { status: 400 });
      }
      if (!accessKeySecret || accessKeySecret.length < 10) {
        return NextResponse.json({ error: "请填写完整的阿里云 AccessKey Secret。" }, { status: 400 });
      }
      try {
        await verifyAliyunAccess({ accessKeyId, accessKeySecret }, getPublicBaseDomain());
      } catch (err) {
        const msg = errorMessage(err, "阿里云验证失败");
        return NextResponse.json({ error: `阿里云验证失败：${msg}` }, { status: 400 });
      }
      setSetting(AK_ID, accessKeyId);
      setSetting(AK_SECRET, encryptApiKey(accessKeySecret));
      return NextResponse.json({ ...settingsPayload(projectId), message: "阿里云 DNS 凭证已验证并加密保存。" });
    }

    if (action === "publish") {
      const project = getProject(projectId);
      if (!project) return NextResponse.json({ error: "项目不存在或已被删除。" }, { status: 404 });
      if (!project.currentRevisionId) return NextResponse.json({ error: "请先完成首次构建并交付预览，再发布公网体验地址。" }, { status: 409 });
      const rev = getRevision(project.currentRevisionId);
      if (!rev || rev.status !== "ready") return NextResponse.json({ error: "当前版本尚未构建完成，暂时不能发布。" }, { status: 409 });
      const active = activeCredentials();
      if (!active) return NextResponse.json({ error: "请先在下方配置阿里云 DNS AccessKey，再生成在线体验地址。" }, { status: 400 });
      const pub = getOrCreatePublication(projectId);
      const beforeStatus = pub.status;
      updatePublication(projectId, { status: "pending", lastError: null });
      try {
        const result = await ensureAliyunCname(active.creds, {
          domainName: getPublicBaseDomain(),
          rr: recordRr(pub),
          value: getCnameTarget(),
          ttl: 600,
        });
        const updated = updatePublication(projectId, {
          status: "active",
          recordId: result.recordId,
          target: getCnameTarget(),
          lastError: null,
          publishedAt: beforeStatus === "active" && pub.publishedAt ? pub.publishedAt : new Date().toISOString(),
        });
        if (beforeStatus !== "active" || result.action !== "unchanged") {
          addEvent(projectId, "publication_published", "在线体验已发布", `${publicUrl(pub.host)} · DNS ${result.action === "created" ? "已创建" : result.action === "updated" ? "已更新" : "已是最新"}`);
        }
        return NextResponse.json({
          ...settingsPayload(projectId),
          dnsAction: result.action,
          message: result.action === "unchanged"
            ? "阿里云解析记录已是最新，在线地址可直接访问。"
            : "已在阿里云自动写入 CNAME 解析，通常几分钟内生效。之后迭代交付会自动更新线上内容。",
        });
      } catch (err) {
        const message = errorMessage(err, "Aliyun DNS 发布失败");
        updatePublication(projectId, { status: beforeStatus === "active" ? "active" : "error", lastError: message });
        console.error("[api/publications] publish failed", err);
        return NextResponse.json({ error: `发布失败：${message}`, ...settingsPayload(projectId) }, { status: 502 });
      }
    }

    if (action === "check_dns") {
      const pub = getPublication(projectId);
      if (!pub) return NextResponse.json({ error: "这个项目还没有公网发布记录。" }, { status: 404 });
      const result = await checkPublicCname(pub.host, getCnameTarget());
      return NextResponse.json({ ...result, url: publicUrl(pub.host), publication: pubView(pub) });
    }

    if (action === "unpublish") {
      const pub = getPublication(projectId);
      if (!pub) return NextResponse.json({ ...settingsPayload(projectId), message: "该项目尚未发布。" });
      const active = activeCredentials();
      if (active && pub.recordId) {
        try {
          await deleteAliyunRecord(active.creds, pub.recordId);
        } catch (err) {
          if (err instanceof AliyunDnsError && /RecordNotExist|InvalidRecordId|NotFound/i.test(err.code)) {
            /* already gone */
          } else {
            console.error("[api/publications] unpublish DNS cleanup failed", err);
            return NextResponse.json({ error: `无法删除阿里云解析：${errorMessage(err, "请稍后重试")}` }, { status: 502 });
          }
        }
      }
      deletePublication(projectId);
      addEvent(projectId, "publication_removed", "已关闭公网访问", pub.host);
      return NextResponse.json({ ...settingsPayload(projectId), message: "已关闭公网访问并清理 DNS 解析。" });
    }

    return NextResponse.json({ error: "未知操作。" }, { status: 400 });
  } catch (err) {
    console.error("[api/publications] POST failed", err);
    return NextResponse.json({ error: errorMessage(err, "公网发布操作失败。") }, { status: 500 });
  }
}
