# Security Policy · 安全策略

## Architecture & Threat Model

**游目通鉴（Tongjian Atlas，https://youmutongjian.top）** 是一个纯静态前端开源项目，托管于腾讯云 EdgeOne Pages 边缘节点：

- **无服务端状态**：不包含后端 API、数据库、用户登录系统、Cookie 会话或第三方分析追踪脚本。
- **数据本地隔离**：伴读界面中的「积木/JSON」导入与点图定标仅在访客本地浏览器内存中运行，不会上传至任何服务器，也不会影响其他访客。
- **传输与浏览器防护**：全站强制 HTTPS，通过根目录 [`edgeone.json`](./edgeone.json) 下发 `Content-Security-Policy`（限制 `connect-src 'self'`、`object-src 'none'` 与 `frame-ancestors 'self'`）、`Strict-Transport-Security`、`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy` 与 `Permissions-Policy`。

## Reporting a Vulnerability · 漏洞反馈

如果你在 https://youmutongjian.top 或本仓库代码中发现潜在安全问题（例如跨站脚本 XSS、CSP 策略缺陷、恶意重定向或敏感信息暴露），请勿在公开 Issue 中直接贴出可利用载荷，请通过以下方式联系维护者：

1. **推荐**：使用本仓库的 [GitHub Private Vulnerability Reporting / Security Advisories](https://github.com/guinanren0206011-hue/tongjian-atlas/security/advisories/new) 私密提交报告。
2. 如属非敏感的史实数据勘误或界面问题，请直接提交常规 [GitHub Issue](https://github.com/guinanren0206011-hue/tongjian-atlas/issues)。

收到有效安全报告后，维护者会尽快核实并推送修复版本。
