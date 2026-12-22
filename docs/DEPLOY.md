# 生产部署速查（形所 MORPH · 当前状态）

> 本文记录本次实际部署的服务器布局与运维方式，不包含密钥。**当前按用户要求仅使用 HTTP + 3000 端口**；不监听 80 / 443，也不再使用 HTTPS。

## 当前拓扑

| 项 | 值 |
| --- | --- |
| 服务器 | `root@39.105.171.155`（CentOS 7.9，cn-beijing，2C/4G） |
| 对外入口 | Caddy 监听 `0.0.0.0:3000`（纯 HTTP） |
| Next 应用 | 仅监听 `127.0.0.1:3001`，systemd `morph.service`，`Restart=always` |
| 应用目录 | `/opt/morph/app`（morph 用户） |
| 数据 | `/var/lib/morph/morph.db` + `/var/lib/morph/.secret`（600，仅 morph） |
| Node | `/opt/node` = Node v24.24.0 official **unofficial glibc-2.17 build**（CentOS 7 glibc 2.17 无法加载官方 Node 24 与原生 SWC） |
| 反向代理 | Caddy 2.11.9，systemd `caddy.service`，配置 `/etc/caddy/Caddyfile`；**只有 :3000** |
| 环境变量 | `/etc/morph/morph.env`（600） |
| 平台地址 | `http://xingsuo.ihaveagoodidea.vip:3000` |
| 已发布项目 | 「半页书房」：`http://e255eeccb5-demo.ihaveagoodidea.vip:3000` |
| DNS | `xingsuo` A → `39.105.171.155`（通过阿里云 API 从 127.0.0.1 修正）；`e255eeccb5-demo` CNAME → `xingsuo.ihaveagoodidea.vip` |

### 环境变量（/etc/morph/morph.env）

```env
NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1
DATABASE_PATH=/var/lib/morph/morph.db
MORPH_PUBLIC_BASE_DOMAIN=ihaveagoodidea.vip
MORPH_PLATFORM_HOST=xingsuo.ihaveagoodidea.vip
MORPH_PUBLIC_CNAME_TARGET=xingsuo.ihaveagoodidea.vip
MORPH_PUBLIC_SCHEME=http
MORPH_PUBLIC_PORT=3000
MORPH_INTERNAL_ORIGIN=http://127.0.0.1:3001
NODE_OPTIONS=--max-old-space-size=1536
```

`publicUrl()` 会输出 `http://<host>:3000`；`MORPH_INTERNAL_ORIGIN` 用于 Next Proxy 把 demo Host 的根路径重写给自己的 HTTP 监听（避免通过 HTTPS 转发时重写到 `https://localhost` 失败）。

### Caddy 最终配置（HTTP 3000）

```caddyfile
{
	admin off
	auto_https off
}

:3000 {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3001
	header {
		-Server
	}
}
```

`src/proxy.ts` 再由 Host 分流：`*-demo.ihaveagoodidea.vip/` → `/api/public-site`；平台 Host 正常进入形所工作台。Caddy 不监听 80/443；`ss -ltnp` 已确认只有 `:3000`（Caddy）与 `127.0.0.1:3001`（Next）。

## 两个重要事实

### 1. 阿里云 ICP 阻断（域名 HTTP 访问 403）

现在访问 `http://xingsuo.ihaveagoodidea.vip:3000` 或 `http://e255eeccb5-demo.ihaveagoodidea.vip:3000` 会收到 **403 Non-compliance ICP Filing**，响应头 `Server: Beaver`，页面来自阿里云备案拦截系统。这是阿里云针对大陆 ECS 上未备案域名的 HTTP 拦截，与 Node/Caddy 无关。

**完成 ICP 备案之前，域名 HTTP 地址无法打开。** 可选处理：
- 完成该域名（及对应二级域名规则）的 ICP 备案后重试；备案通过后无需改代码。
- 或把服务迁到香港/境外服务器。

**当前可用的临时入口（不依赖域名解析）**：
- 形所平台：`http://39.105.171.155:3000/`（已验证 200）
- 已发布项目临时预览：`http://39.105.171.155:3000/api/public-site?host=e255eeccb5-demo.ihaveagoodidea.vip`（已验证 200，返回真实「半页书房」应用）

HTTPS on 3000 曾验证可行，但按用户明确要求最终改为纯 HTTP，没有保留 TLS 或 HSTS。

### 2. Harness AI 不在服务器上

本机 Harness 共享桥只存在于 Mac，服务器访问不到。复制的数据库把 `ai_provider` 切到 `demo`，4 个项目、历史数据、阿里云 DNS 凭证、publication 状态都完整保留。线上要真实模型，请在服务器「AI 引擎设置」填写 OpenAI 兼容/Anthropic Key（或环境变量）。**Harness AI 只能本机使用**。
注意：纯 HTTP 下如果在线上设置里输入 API Key，会明文经过网络；当前仅保留 demo 引擎。若要长期公开使用，建议完成备案后恢复 HTTPS 再填 Key。

## 数据与历史

- 数据库备份复制自本地 `data/morph.db`；包含 4 个项目（你的「半页书房」当前 showcase/v2）、3 个示例、revision/QA/工作项，以及真实的阿里云 DNS 凭证（加密）。
- `.secret` 已随库一起复制到 `/var/lib/morph/.secret`（600），否则旧密文无法解密；轮换 `APP_SECRET` 后需重新填写阿里云 Key。
- `publications` 表里 `e255eeccb5-demo` 的 `record_id=2135256072490417152`，状态 active；阿里云 DNS 记录已存在。

## 更新与重启

```bash
# 只需同步 src/package 配置等源码到 /opt/morph/app，然后：
ssh root@39.105.171.155 'cd /opt/morph/app && PATH=/opt/node/bin:$PATH pnpm install --frozen-lockfile && PATH=/opt/node/bin:$PATH pnpm build:webpack && chown -R morph:morph /opt/morph/app/.next && systemctl restart morph'
```

**必须使用 `pnpm build:webpack`**：CentOS 7 的 glibc 2.17 无法加载 `@next/swc-linux-x64-gnu`，Next 16 默认 Turbopack 构建会报缺少 native 绑定。运行时 `next start` 日志里的 SWC 警告可忽略。
本机/macOS 可以继续用 `pnpm build`；Linux 服务器不要复制 macOS 的 `.next`，必须在服务器上构建。

## 运维命令

```bash
systemctl status morph caddy
journalctl -u morph -n 80 --no-pager
journalctl -u caddy -n 80 --no-pager
curl -sS -H 'Host: xingsuo.ihaveagoodidea.vip' http://127.0.0.1:3000/ | head
curl -sS 'http://127.0.0.1:3001/api/publications?projectId=prj_afb7764e881747'
```

- 数据与密钥不要提交到 Git；备份时复制 `/var/lib/morph/morph.db` + `.secret`（停机或用 sqlite backup API）。
- 若修改域名/端口：改 `/etc/morph/morph.env` 的 `MORPH_PUBLIC_BASE_DOMAIN` / `MORPH_PLATFORM_HOST` / `MORPH_PUBLIC_CNAME_TARGET` / `MORPH_PUBLIC_SCHEME` / `MORPH_PUBLIC_PORT` 后 `systemctl restart morph`。已发布的 CNAME 记录需先「关闭公网访问」再重新发布。
- 如日后 ICP 备案完成并希望恢复 HTTPS：可申请 `*.ihaveagoodidea.vip` 证书（DNS-01，通过阿里云 DNS）并让 Caddy 在 3000 上用 TLS；项目代码已含 `/api/publications/certify` 按需签发端点，随时可接回（不要用 80/443）。
