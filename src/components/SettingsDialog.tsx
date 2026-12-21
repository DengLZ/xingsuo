"use client";

import { useEffect, useState } from "react";
import { BrainCircuit, Check, ExternalLink, Info, KeyRound, PlugZap, ShieldCheck, Sparkles, X } from "lucide-react";
import { api } from "@/lib/client";
import type { ProviderId, SettingsInfo } from "@/lib/types";
import { useToast } from "./providers";

interface Defaults {
  demo: { baseUrl: string; model: string; label: string };
  openai: { baseUrl: string; model: string; label: string };
  anthropic: { baseUrl: string; model: string; label: string };
}

const PROVIDERS: Array<{ id: ProviderId; name: string; icon: typeof Sparkles; desc: string }> = [
  { id: "demo", name: "演示引擎", icon: Sparkles, desc: "内置规则化生成，离线可用，零配置体验完整流程" },
  { id: "openai", name: "OpenAI 兼容", icon: PlugZap, desc: "DeepSeek、OpenAI、通义千问等兼容 /chat/completions 的模型" },
  { id: "anthropic", name: "Anthropic", icon: BrainCircuit, desc: "Claude Messages API，适合长文本与复杂前端生成" },
];

const OPENAI_PRESETS = [
  { label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { label: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4.1-mini" },
  { label: "通义千问", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
];

export function SettingsDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved?: (info: SettingsInfo) => void }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [info, setInfo] = useState<SettingsInfo | null>(null);
  const [defaults, setDefaults] = useState<Defaults | null>(null);
  const [provider, setProvider] = useState<ProviderId>("demo");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setMessage(null);
    setApiKey("");
    api<{ info: SettingsInfo; defaults: Defaults }>("/api/settings")
      .then((data) => {
        if (cancelled) return;
        setInfo(data.info);
        setDefaults(data.defaults);
        setProvider(data.info.provider);
        setBaseUrl(data.info.baseUrl);
        setModel(data.info.model);
      })
      .catch((err) => !cancelled && setMessage({ ok: false, text: err instanceof Error ? err.message : "读取设置失败" }))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const chooseProvider = (id: ProviderId) => {
    setProvider(id);
    setMessage(null);
    setApiKey("");
    if (defaults?.[id]) {
      setBaseUrl(defaults[id].baseUrl);
      setModel(defaults[id].model);
    }
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const data = await api<{ info: SettingsInfo; defaults: Defaults }>("/api/settings", {
        method: "POST",
        body: { action: "save", provider, baseUrl, model, apiKey, clearKey: false },
      });
      setInfo(data.info);
      setDefaults(data.defaults);
      setApiKey("");
      onSaved?.(data.info);
      toast(data.info.provider === "demo" ? "已切换到演示引擎" : `已保存并启用 ${data.info.model}`, "success");
      setMessage({ ok: true, text: data.info.provider === "demo" ? "演示引擎已启用，可以关闭窗口继续使用。" : "设置已加密保存。建议点击下方「测试连接」确认服务可达。" });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "保存失败，请重试。" });
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setMessage(null);
    try {
      const res = await api<{ ok: boolean; message: string; latencyMs?: number }>("/api/settings", { method: "POST", body: { action: "test" } });
      setMessage({ ok: res.ok, text: res.message + (res.ok && res.latencyMs ? `（${res.latencyMs} ms）` : "") });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "测试失败" });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="ui-overlay" onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()} role="presentation">
      <div className="ui-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="flex items-start justify-between gap-4 px-7 pt-7 pb-5">
          <div>
            <div className="ui-kicker mb-2"><span className="ui-kicker-dot" /> AI ENGINE</div>
            <h2 id="settings-title" className="text-[24px] font-extrabold tracking-[-0.03em]">选择驱动工坊的大脑</h2>
            <p className="text-[13px] text-muted mt-1.5 leading-relaxed">默认使用内置演示引擎，零配置即可完整试玩。接入真实模型后，可进行开放式需求分析、任意应用生成与自然语言改版。</p>
          </div>
          <button type="button" className="ui-iconbtn" onClick={onClose} disabled={saving} aria-label="关闭设置"><X size={19} /></button>
        </div>

        <div className="px-7 pb-7">
          {loading ? (
            <div className="space-y-3 py-6">
              <div className="ui-shimmer h-28 rounded-2xl" />
              <div className="ui-shimmer h-20 rounded-2xl" />
            </div>
          ) : (
            <>
              <div className="settings-provider-grid">
                {PROVIDERS.map((p) => {
                  const Icon = p.icon;
                  const active = provider === p.id;
                  return (
                    <button key={p.id} type="button" className={`settings-provider ${active ? "active" : ""}`} onClick={() => chooseProvider(p.id)} aria-pressed={active}>
                      {active && <span className="settings-provider-check"><Check size={12} strokeWidth={3} /></span>}
                      <span className="settings-provider-icon"><Icon size={18} /></span>
                      <strong>{p.name}</strong>
                      <span>{p.desc}</span>
                    </button>
                  );
                })}
              </div>

              {provider === "demo" ? (
                <div className="mt-5 space-y-3">
                  <div className="settings-note">
                    <Info size={15} />
                    <div>
                      <strong className="text-ink font-semibold">关于演示引擎，我们保持透明：</strong> 它是内置的确定性生成器，按识别到的需求类型（任务、预约、记账、习惯、点单、客户、库存、阅读、笔记等）生成真实可用的完整应用，并支持常见修改意图（改文案、改主色、改风格、调尺寸、显示/隐藏功能等）。它无需密钥、离线稳定，但不等同于大语言模型的开放生成能力。涉及生产或开放式需求时，请接入真实模型。
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[11.5px] text-muted"><ShieldCheck size={14} className="text-[var(--green)]" /> 演示引擎不发送任何数据到外部网络。</div>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {provider === "openai" && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11.5px] text-muted mr-1">快捷预设</span>
                      {OPENAI_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className="ui-pill ui-pill-neutral hover:bg-[var(--paper-deep)] transition-colors"
                          onClick={() => {
                            setBaseUrl(preset.baseUrl);
                            setModel(preset.model);
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="settings-field">
                      <label htmlFor="set-base">Base URL</label>
                      <input id="set-base" className="ui-input font-code text-[12px]" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" spellCheck={false} autoComplete="off" />
                      <small>{provider === "anthropic" ? "默认 https://api.anthropic.com/v1，将自动拼接 /messages。" : "OpenAI 兼容地址，将自动拼接 /chat/completions。"}</small>
                    </div>
                    <div className="settings-field">
                      <label htmlFor="set-model">模型名称</label>
                      <input id="set-model" className="ui-input font-code text-[12px]" value={model} onChange={(e) => setModel(e.target.value)} placeholder="例如 deepseek-chat" spellCheck={false} autoComplete="off" />
                      <small>模型需具备较强的指令遵循与长文本输出能力（生成完整 HTML 约需 8k–16k tokens）。</small>
                    </div>
                  </div>
                  <div className="settings-field">
                    <label htmlFor="set-key" className="flex items-center gap-1.5"><KeyRound size={13} /> API Key</label>
                    <input
                      id="set-key"
                      type="password"
                      className="ui-input font-code text-[12px]"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={info?.provider === provider && info.hasKey ? `已保存 ${info.maskedKey} · 留空则保持不变` : "粘贴你的 API Key"}
                      autoComplete="new-password"
                      spellCheck={false}
                    />
                    <small>密钥使用 AES-256-GCM 加密后仅保存在本机服务端的 SQLite 中；接口只会返回掩码，绝不会写入生成的应用或发送到浏览器。</small>
                  </div>
                  <div className="settings-note">
                    <ShieldCheck size={15} />
                    <div>真实模型通过当前服务端代理调用，请确保服务端可以访问对应 API。模型输出偶尔可能不完整或未完全遵循验收标准，请在预览与自检中验收，并通过批注继续迭代。若生成 HTML 被截断，请换用支持更长输出的模型。</div>
                  </div>
                </div>
              )}

              {message && (
                <div className={`mt-4 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[12.5px] leading-relaxed ${message.ok ? "bg-[var(--green-soft)] text-[var(--green)]" : "bg-[var(--red-soft)] text-[var(--red)]"}`}>
                  {message.ok ? <Check size={15} className="mt-0.5 flex-none" /> : <Info size={15} className="mt-0.5 flex-none" />}
                  <span className="break-words">{message.text}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 mt-6 pt-5 border-t border-line flex-wrap">
                <div className="text-[11.5px] text-muted leading-relaxed max-w-[330px]">
                  {info ? (
                    <>当前生效：<span className="text-ink font-semibold">{info.engineName}</span>{info.provider !== "demo" && info.hasKey ? ` · 密钥 ${info.maskedKey}` : ""}</>
                  ) : "正在读取当前配置…"}
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" className="ui-btn ui-btn-ghost" onClick={onClose} disabled={saving}>关闭</button>
                  <button type="button" className="ui-btn ui-btn-outline" onClick={test} disabled={saving || testing || loading}>
                    {testing ? <span className="ui-spinner"><Sparkles size={15} /></span> : <PlugZap size={15} />} 测试连接
                  </button>
                  <button type="button" className="ui-btn ui-btn-accent" onClick={save} disabled={saving || testing || loading}>
                    {saving ? <span className="ui-spinner"><Sparkles size={15} /></span> : <Check size={15} />} {saving ? "保存中…" : "保存并应用"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
