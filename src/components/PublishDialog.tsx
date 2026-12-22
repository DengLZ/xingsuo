"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check, CheckCircle2, CircleAlert, Copy, ExternalLink, Globe2, Info, LoaderCircle, RefreshCw, Server, ShieldCheck, X,
} from "lucide-react";
import { api } from "@/lib/client";
import { useToast } from "@/components/providers";
import type { Publication } from "@/lib/types";

interface PublicationView extends Publication {
  url: string;
  rr: string;
}

interface PublishSettings {
  domain: { baseDomain: string; platformHost: string; cnameTarget: string; scheme: string };
  credentials: { accessKeyIdMasked: string; hasSecret: boolean; configured: boolean; source: "database" | "env" | "incomplete" | "none" };
  publication: PublicationView | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  currentVersion: number;
  onChanged: () => Promise<void> | void;
}

export function PublishDialog({ open, onClose, projectId, projectName, currentVersion, onChanged }: Props) {
  const { toast } = useToast();
  const [settings, setSettings] = useState<PublishSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [accessKeyId, setAccessKeyId] = useState("");
  const [accessKeySecret, setAccessKeySecret] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<PublishSettings>(`/api/publications?projectId=${encodeURIComponent(projectId)}`);
      setSettings(data);
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "读取公网发布配置失败" });
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (!open) return;
    setAccessKeyId("");
    setAccessKeySecret("");
    setMessage(null);
    void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !publishing && !saving) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, publishing, saving, onClose]);

  if (!open) return null;
  const pub = settings?.publication ?? null;
  const domain = settings?.domain;
  const creds = settings?.credentials;

  const publish = async () => {
    if (publishing) return;
    setPublishing(true);
    setMessage(null);
    try {
      const data = await api<PublishSettings & { message?: string }>("/api/publications", { method: "POST", body: { action: "publish", projectId } });
      setSettings({ domain: data.domain, credentials: data.credentials, publication: data.publication });
      setMessage({ ok: true, text: data.message || "公网体验地址已准备好。" });
      await onChanged();
      toast("已生成在线体验地址", "success");
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "发布失败，请重试。" });
      await load();
    } finally {
      setPublishing(false);
    }
  };

  const saveDns = async () => {
    if (saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const data = await api<PublishSettings & { message?: string }>("/api/publications", {
        method: "POST",
        body: { action: "save_aliyun", projectId, accessKeyId, accessKeySecret },
      });
      setSettings({ domain: data.domain, credentials: data.credentials, publication: data.publication });
      setAccessKeyId("");
      setAccessKeySecret("");
      setMessage({ ok: true, text: data.message || "阿里云 DNS 凭证已验证并保存。" });
      toast("阿里云 DNS 凭证已验证并保存", "success");
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "验证或保存失败，请重试。" });
    } finally {
      setSaving(false);
    }
  };

  const unpublish = async () => {
    if (!pub || unpublishing) return;
    if (!window.confirm("关闭公网访问会删除这个项目已发布的子域名与阿里云 DNS 记录，确定继续吗？")) return;
    setUnpublishing(true);
    setMessage(null);
    try {
      const data = await api<PublishSettings & { message?: string }>("/api/publications", { method: "POST", body: { action: "unpublish", projectId } });
      setSettings({ domain: data.domain, credentials: data.credentials, publication: data.publication });
      setMessage({ ok: true, text: data.message || "已关闭公网访问并清理 DNS 解析。" });
      await onChanged();
      toast("已关闭公网访问", "success");
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "关闭公网访问失败，请重试。" });
      await load();
    } finally {
      setUnpublishing(false);
    }
  };

  const checkDns = async () => {
    if (checking || !pub) return;
    setChecking(true);
    setMessage(null);
    try {
      const data = await api<{ ready: boolean; records: string[]; error?: string; url: string }>("/api/publications", { method: "POST", body: { action: "check_dns", projectId } });
      if (data.ready) setMessage({ ok: true, text: `CNAME 已生效，${data.url} 现在可以从公网访问。` });
      else setMessage({ ok: false, text: `${data.error || "CNAME 暂未生效"}${data.records?.length ? ` 当前解析：${data.records.join("、")}` : ""}。如果你刚发布，等几分钟后再试。` });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "检查解析失败。" });
    } finally {
      setChecking(false);
    }
  };

  const copyUrl = async () => {
    if (!pub?.url) return;
    try {
      await navigator.clipboard.writeText(pub.url);
      toast("在线体验链接已复制", "success");
    } catch {
      toast("复制失败，请手动选中链接复制", "error");
    }
  };

  return (
    <div className="ui-overlay" onMouseDown={(e) => e.target === e.currentTarget && !publishing && !saving && onClose()} role="presentation">
      <div className="ui-modal publish-modal" role="dialog" aria-modal="true" aria-labelledby="publish-title">
        <div className="flex items-start justify-between gap-4 px-7 pt-7 pb-5">
          <div>
            <div className="ui-kicker mb-2"><span className="ui-kicker-dot" /> PUBLIC DELIVERY</div>
            <h2 id="publish-title" className="text-[24px] font-extrabold tracking-[-0.03em]">把「{projectName}」发布到线上</h2>
            <p className="text-[13px] text-muted mt-1.5 leading-relaxed">每个项目获得一个随机的 <span className="font-code">xxx-demo.{domain?.baseDomain || "ihaveagoodidea.vip"}</span> 地址，自动在阿里云添加解析。打开链接就能直接体验当前版本 v{currentVersion}。</p>
          </div>
          <button type="button" className="ui-iconbtn" onClick={onClose} disabled={publishing || saving} aria-label="关闭发布窗口"><X size={19} /></button>
        </div>

        <div className="px-7 pb-7">
          {loading && !settings ? (
            <div className="space-y-3 py-4"><div className="ui-shimmer h-30 rounded-2xl" /><div className="ui-shimmer h-44 rounded-2xl" /></div>
          ) : (
            <>
              <section className="publish-section">
                <div className="publish-section-head">
                  <div className="flex items-center gap-2"><span className="publish-step">1</span><strong>在线体验地址</strong></div>
                  {pub?.status === "active" ? <span className="ui-pill ui-pill-green"><CheckCircle2 size={11} /> 已上线</span> : pub?.status === "error" ? <span className="ui-pill ui-pill-red"><CircleAlert size={11} /> 上次发布失败</span> : <span className="ui-pill ui-pill-neutral">尚未发布</span>}
                </div>
                <p className="publish-desc">发布后的页面就是应用本身，不是形所后台。它会自动跟随当前生效版本；之后每次迭代交付，线上内容自动更新，无需重新发布。</p>
                {pub && (
                  <>
                    <div className="publish-url">
                      <Globe2 size={15} className="flex-none text-[var(--accent-deep)]" />
                      <code>{pub.url}</code>
                      <button type="button" className="publish-copy" onClick={() => void copyUrl()} title="复制在线体验链接" aria-label="复制在线体验链接"><Copy size={14} /></button>
                    </div>
                    {pub.status === "error" && pub.lastError && <div className="publish-error"><CircleAlert size={14} /><span>{pub.lastError}</span></div>}
                    <div className="publish-target-line"><span>CNAME 记录</span><code>{pub.rr} → {settings?.domain.cnameTarget}</code></div>
                  </>
                )}
                {!pub && domain && (
                  <div className="publish-target-line"><span>将创建的地址</span><code>随机字符串-demo.{domain.baseDomain} → {domain.cnameTarget}</code></div>
                )}
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  {pub?.status === "active" && (
                    <>
                      <a className="ui-btn ui-btn-accent ui-btn-sm" href={pub.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> 打开在线体验</a>
                      <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => void checkDns()} disabled={checking}>{checking ? <LoaderCircle size={14} className="ui-spinner" /> : <RefreshCw size={14} />} 检查解析</button>
                    </>
                  )}
                  <button type="button" className={`ui-btn ui-btn-sm ${pub?.status === "active" ? "ui-btn-ghost" : "ui-btn-dark"}`} onClick={() => void publish()} disabled={publishing || saving || unpublishing}>
                    {publishing ? <><LoaderCircle size={14} className="ui-spinner" /> 正在添加 DNS 解析…</> : <><Globe2 size={14} /> {pub ? (pub.status === "active" ? "更新解析" : "重新发布") : "生成随机地址并发布"}</>}
                  </button>
                  {pub && <button type="button" className="ml-auto text-[10.5px] font-semibold text-[var(--red)] hover:underline disabled:opacity-50" onClick={() => void unpublish()} disabled={publishing || saving || unpublishing}>{unpublishing ? "正在关闭…" : "关闭公网访问"}</button>}
                </div>
                {pub?.status === "active" && <div className="publish-note"><ShieldCheck size={13} /><span>发布后 DNS 生效可能需要几分钟；如果打不开，点「检查解析」或稍后再试。请确保平台域名 {domain?.platformHost} 已经指向部署形所的服务器。</span></div>}
              </section>

              <section className="publish-section">
                <div className="publish-section-head">
                  <div className="flex items-center gap-2"><span className="publish-step">2</span><strong>阿里云 DNS 自动解析</strong></div>
                  {creds?.configured ? <span className="ui-pill ui-pill-green"><Check size={11} /> 凭证已配置</span> : <span className="ui-pill ui-pill-amber"><Info size={11} /> 需要配置</span>}
                </div>
                <p className="publish-desc">填入阿里云 AccessKey 后，形所会按上面的域名自动调用 DNS API：已有记录会更新，没有就新建 CNAME。凭证加密保存在服务端，不会返回给前端。</p>
                <div className="publish-domain-grid">
                  <div><span>主域名</span><strong className="font-code">{domain?.baseDomain || "ihaveagoodidea.vip"}</strong></div>
                  <div><span>CNAME 目标</span><strong className="font-code">{domain?.cnameTarget || "xingsuo.ihaveagoodidea.vip"}</strong></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div className="settings-field">
                    <label htmlFor="aliyun-id">AccessKey ID</label>
                    <input id="aliyun-id" className="ui-input font-code text-[12px]" value={accessKeyId} onChange={(e) => setAccessKeyId(e.target.value)} placeholder={creds?.accessKeyIdMasked ? `已保存 ${creds.accessKeyIdMasked} · 留空保持不变` : "LTAI…"} autoComplete="off" spellCheck={false} disabled={saving || publishing} />
                  </div>
                  <div className="settings-field">
                    <label htmlFor="aliyun-secret">AccessKey Secret</label>
                    <input id="aliyun-secret" type="password" className="ui-input font-code text-[12px]" value={accessKeySecret} onChange={(e) => setAccessKeySecret(e.target.value)} placeholder={creds?.hasSecret ? "已加密保存 · 留空保持不变" : "粘贴你的 AccessKey Secret"} autoComplete="new-password" spellCheck={false} disabled={saving || publishing} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => void saveDns()} disabled={saving || publishing}>{saving ? <><LoaderCircle size={14} className="ui-spinner" /> 正在验证阿里云…</> : <><ShieldCheck size={14} /> 保存并验证</>}</button>
                  {creds?.configured && <small className="text-[10.5px] text-muted">已验证可用（{creds.source === "env" ? "来自环境变量" : "来自本机加密存储"}）</small>}
                </div>
                <div className="publish-note"><Server size={13} /><span>建议在阿里云 RAM 创建一个只用于此用途的用户，并只授予 <strong>AliyunDNSFullAccess</strong>；对应域名为 {domain?.baseDomain}。环境变量也可配置：<code>ALIYUN_ACCESS_KEY_ID</code> / <code>ALIYUN_ACCESS_KEY_SECRET</code>。</span></div>
              </section>

              {message && (
                <div className={`publish-message ${message.ok ? "ok" : ""}`}>
                  {message.ok ? <Check size={15} className="mt-0.5 flex-none" /> : <Info size={15} className="mt-0.5 flex-none" />}
                  <span className="break-words">{message.text}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 mt-5 pt-4 border-t border-line">
                <button type="button" className="ui-btn ui-btn-ghost" onClick={onClose} disabled={publishing || saving}>关闭</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
