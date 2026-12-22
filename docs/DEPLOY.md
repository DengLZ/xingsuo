# 生产部署速查（形所 MORPH）

> 本文记录本次实际部署的服务器布局与运维方式；不包含任何密钥。目标：`https://xingsuo.ihaveagoodidea.vip` 运行形所，生成的已发布项目通过 `https://<slug>-demo.ihaveagoodidea.vip` 访问。

## 本次部署

| 项 | 值 |
| --- | --- |
| 服务器 | `root@39.105.171.155`（CentOS 7.9，cn-beijing，2C/4G） |
| 应用目录 | `/opt/morph/app`（morph 用户） |
| 数据 | `/var/lib/morph/morph.db` + `/var/lib/morph/.secret`（600，仅 morph） |
| Node | `/opt/node` = Node v24.24.0 official **unofficial glibc-2.17 build**（CentOS 7 的 glibc 2.17 无法加载官方 Node 24 及其原生 SWC） |
| 进程管理 | systemd `morph.service`（`127.0.0.1:3000`），`Restart=always` |
| 反向代理 / TLS | Caddy 2.11.9 `/usr/local/bin/caddy`，systemd `caddy.service`，配置 `/etc/caddy/Caddyfile`，监听 `:80` / `:443` |
| 环境变量 | `/etc/morph/morph.env`（600）；`DATABASE_PATH`、`MORPH_PUBLIC_BASE_DOMAIN`、`MORPH_PLATFORM_HOST`、`MORPH_PUBLIC_CNAME_TARGET`、`MORPH_PUBLIC_SCHEME` |
| 当前域名 | `xingsuo.ihaveagoodidea.vip` 的 A 记录 → `39.105.171.155`（已通过阿里云 API 更新） |
| 当前已发布项目 | `半页书房`（项目 `prj_afb7764e881747`）：`https://e255eeccb5-demo.ihaveagoodidea.vip`，CNAME → `xingsuo.ihaveagoodidea.vip` |

## 未完成的一步：阿里云安全组

部署时本机到服务器的 **80 / 443 / 3000 端口全部入站超时**，只有 22 端口可达；服务器本机 `iptables` 默认 ACCEPT，故判断为阿里云 **安全组** 未放行。已用保存的阿里云 Key 尝试只读 `DescribeSecurityGroups`，返回 `403 Forbidden.RAM`，该 Key 只有 DNS 权限，不能修改 ECS 安全组。

请在阿里云控制台为实例 `i-2ze50udhnz6lf21hjrgb` 的安全组添加入方向规则：

- TCP 80，源 `0.0.0.0/0`（HTTP → HTTPS 跳转 + Caddy ACME HTTP-01）
- TCP 443，源 `0.0.0.0/0`（HTTPS）

放行后不需要重启服务。Caddy 已为 `xingsuo.ihaveagoodidea.vip` 与 `*.ihaveagoodidea.vip` 配置自动 HTTPS；通配子域按需签发（`tls { on_demand }`），签发前会询问 `http://127.0.0.1:3000/api/publications/certify?domain=...`，只允许已发布项目与平台域名（已验证 active=200 / random=403）。也可给 Key 补 ECS 安全组管理权限后自动添加这两条规则。

## 反向代理行为

`/etc/caddy/Caddyfile`：

- `xingsuo.ihaveagoodidea.vip` → `reverse_proxy 127.0.0.1:3000`
- `*.ihaveagoodidea.vip` → on-demand TLS → `reverse_proxy 127.0.0.1:3000`
- 自动 HTTP→HTTPS 308；Caddy 以 `caddy` 用户运行，并有 `cap_net_bind_service` 绑定低端口。

Next 的 `src/proxy.ts` 再按 Host 路由：`*-demo.ihaveagoodidea.vip/` → `/api/public-site`；`xingsuo` Host 正常进形所工作台。线上页面读取 `publications` 表；页面自动跟随项目当前 revision。

## AI 引擎在服务器上的状态

本机 Harness 共享桥只存在于运行 DSH 的 Mac，服务器无法访问。因此复制的数据库把 `ai_provider` 切到了 `demo`，项目与历史数据完整保留。要让线上也使用真实模型，请在服务器上的「AI 引擎设置」选择 **OpenAI 兼容** 或 **Anthropic** 并填入 API Key（或 `/etc/morph/morph.env` 设 `AI_PROVIDER` 等环境变量）。**Harness AI 仅能在本机使用**。

复制的数据库包含 4 个项目、所有 revision/QA/工作项、真实的阿里云 DNS 凭证（已加密）与已发布记录；`.secret` 已随数据库一起复制，否则旧密文无法解密。轮换 `APP_SECRET` 后需在设置里重新填写阿里云 Key。

## 更新与重启

```bash
# 从本地把最新源码上传到 /opt/morph/app（不含 node_modules / .next / data），然后：
ssh root@39.105.171.155 'cd /opt/morph/app && PATH=/opt/node/bin:$PATH pnpm install --frozen-lockfile && PATH=/opt/node/bin:$PATH pnpm build:webpack && chown -R morph:morph /opt/morph/app/.next && systemctl restart morph'
```

**必须使用 `pnpm build:webpack`**：CentOS 7 的 glibc 2.17 无法加载 `@next/swc-linux-x64-gnu`，Next 16 默认 Turbopack 构建会报要求 native 绑定；`--webpack` 会回退到 SWC WASM 并成功构建。运行时 `next start` 能正常启动（日志里的 SWC 警告可忽略）。

注意：本机改代码后要同步源文件并重新 build；`.next` 不要从 macOS 直接复制，必须在这台 Linux 服务器上构建。`README` 快速开始里保留 `pnpm build`（Turbopack，本地/新系统可用），部署到这台服务器用 `pnpm build:webpack`。

## 运维命令

```bash
systemctl status morph caddy
journalctl -u morph -n 80 --no-pager
journalctl -u caddy -n 80 --no-pager
curl -sS -H 'Host: xingsuo.ihaveagoodidea.vip' http://127.0.0.1:3000/ | head
curl -sS 'http://127.0.0.1:3000/api/publications?projectId=prj_afb7764e881747'
```

- 备份：`python3` 需使用 sqlite3 backup API；停机时可复制 `morph.db` + `.secret`。建议 `sqlite3 /var/lib/morph/morph.db ".backup ..."`（服务器当前没装 sqlite3 CLI，可用 Python）。
- 数据与密钥不要提交到 Git。
- 如果修改域名或 CNAME：改 `/etc/morph/morph.env` 里的 `MORPH_PUBLIC_BASE_DOMAIN` / `MORPH_PUBLIC_CNAME_TARGET` 后 `systemctl restart morph`；已发布项目旧 CNAME/子域名需通过「在线访问 → 关闭公网访问」清理后重新发布。

## 本地验收（公网端口尚未放行时）

```bash
ssh root@39.105.171.155 'curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/'
ssh root@39.105.171.155 "curl -sS -H 'Host: e255eeccb5-demo.ihaveagoodidea.vip' http://127.0.0.1:3000/ | grep -o '<title>[^<]*</title>' | head -1"
ssh root@39.105.171.155 "curl -sS -H 'Host: xingsuo.ihaveagoodidea.vip' http://127.0.0.1:80/ -I | head -1"  # Caddy 308 → HTTPS
```
