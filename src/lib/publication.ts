/**
 * Public demo publications: one stable random subdomain per project.
 * Record metadata lives in SQLite; DNS records are managed through Aliyun DNS.
 */
import crypto from "node:crypto";
import { qAll, qOne, qRun } from "./db";
import { nowIso } from "./utils";
import type { Publication } from "./types";

interface PublicationRow {
  project_id: string;
  slug: string;
  host: string;
  status: Publication["status"];
  provider: string;
  record_id: string | null;
  target: string | null;
  last_error: string | null;
  published_at: string | null;
  updated_at: string;
}

function mapPublication(row: PublicationRow): Publication {
  return {
    projectId: row.project_id,
    slug: row.slug,
    host: row.host,
    status: row.status,
    provider: "aliyun",
    recordId: row.record_id,
    target: row.target,
    lastError: row.last_error,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  };
}

export function getPublicBaseDomain(): string {
  return (process.env.MORPH_PUBLIC_BASE_DOMAIN || "ihaveagoodidea.vip").trim().toLowerCase().replace(/^\.+|\.+$/g, "");
}

export function getPlatformHost(): string {
  return (process.env.MORPH_PLATFORM_HOST || "xingsuo.ihaveagoodidea.vip").trim().toLowerCase().replace(/^\.+|\.+$/g, "");
}

export function getCnameTarget(): string {
  return (process.env.MORPH_PUBLIC_CNAME_TARGET || getPlatformHost()).trim().toLowerCase().replace(/\.+$/g, "");
}

export function getPublicScheme(): string {
  return process.env.MORPH_PUBLIC_SCHEME === "http" ? "http" : "https";
}

export function normalizeHost(host: string): string {
  return String(host || "").trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}

export function getPublicPort(): string {
  const raw = (process.env.MORPH_PUBLIC_PORT || "").trim();
  return /^\d{1,5}$/.test(raw) ? raw : "";
}

export function publicUrl(host: string): string {
  const scheme = getPublicScheme();
  const port = getPublicPort();
  const defaultPort = (scheme === "http" && port === "80") || (scheme === "https" && port === "443");
  return `${scheme}://${normalizeHost(host)}${port && !defaultPort ? `:${port}` : ""}`;
}

export function getPublicationByHost(host: string): Publication | null {
  const row = qOne<PublicationRow>("SELECT * FROM publications WHERE host = ?", [normalizeHost(host)]);
  return row ? mapPublication(row) : null;
}

export function getPublicationBySlug(slug: string): Publication | null {
  const row = qOne<PublicationRow>("SELECT * FROM publications WHERE slug = ?", [slug]);
  return row ? mapPublication(row) : null;
}

export function getPublication(projectId: string): Publication | null {
  const row = qOne<PublicationRow>("SELECT * FROM publications WHERE project_id = ?", [projectId]);
  return row ? mapPublication(row) : null;
}

export function listPublications(): Publication[] {
  return qAll<PublicationRow>("SELECT * FROM publications ORDER BY updated_at DESC").map(mapPublication);
}

/** Reserve a stable, random `<slug>-demo.<base-domain>` host for a project. */
export function getOrCreatePublication(projectId: string): Publication {
  const existing = getPublication(projectId);
  const base = getPublicBaseDomain();
  if (existing && existing.host.endsWith(`.${base}`)) return existing;
  let slug = existing?.slug ?? "";
  let host = existing && existing.host.endsWith(`.${base}`) ? existing.host : "";
  if (!host) {
    for (let i = 0; i < 20; i++) {
      slug = crypto.randomBytes(5).toString("hex");
      host = `${slug}-demo.${base}`;
      if (!getPublicationByHost(host)) break;
      if (i === 19) throw new Error("无法分配公网访问子域名，请稍后重试。");
    }
  }
  const now = nowIso();
  qRun(
    `INSERT INTO publications (project_id, slug, host, status, provider, target, updated_at)
     VALUES (?, ?, ?, 'pending', 'aliyun', ?, ?)
     ON CONFLICT(project_id) DO UPDATE SET slug = excluded.slug, host = excluded.host, target = excluded.target, updated_at = excluded.updated_at`,
    [projectId, slug, host, getCnameTarget(), now],
  );
  return getPublication(projectId)!;
}

export function updatePublication(
  projectId: string,
  patch: Partial<Pick<Publication, "status" | "recordId" | "target" | "lastError" | "publishedAt" | "host" | "slug">>,
): Publication | null {
  const current = getPublication(projectId);
  if (!current) return null;
  qRun(
    `UPDATE publications SET status = ?, record_id = ?, target = ?, last_error = ?, published_at = ?, host = ?, slug = ?, updated_at = ? WHERE project_id = ?`,
    [
      patch.status ?? current.status,
      patch.recordId !== undefined ? patch.recordId : current.recordId,
      patch.target !== undefined ? patch.target : current.target,
      patch.lastError !== undefined ? patch.lastError : current.lastError,
      patch.publishedAt !== undefined ? patch.publishedAt : current.publishedAt,
      patch.host ?? current.host,
      patch.slug ?? current.slug,
      nowIso(),
      projectId,
    ],
  );
  return getPublication(projectId);
}

export function deletePublication(projectId: string): void {
  qRun("DELETE FROM publications WHERE project_id = ?", [projectId]);
}

/** The RR (host label) Aliyun needs for this publication. */
export function recordRr(pub: Pick<Publication, "slug">): string {
  return `${pub.slug}-demo`;
}
