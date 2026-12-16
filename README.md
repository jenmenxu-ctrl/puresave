<p align="center">
  <img src="docs/repo-banner.svg" alt="PureSave Banner" width="100%">
</p>

<p align="center">
  <a href="https://jenmenxu-ctrl.github.io/puresave/"><img src="https://img.shields.io/badge/前端入口-GitHub%20Pages-0F172A?style=flat-square" alt="前端入口"></a>
  <img src="https://img.shields.io/badge/后端引擎-Node.js%20%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node 18+">
  <img src="https://img.shields.io/badge/生态支持-PWA%20%2B%20iOS%20快捷指令-0284C7?style=flat-square" alt="PWA + Shortcut">
</p>

<p align="center">
  <img src="puresave-icon.png" alt="PureSave Icon" width="76">
</p>

<p align="center">
  <b>PureSave</b> 是一款轻量高效的跨平台无损无水印媒体保存工具：粘贴分享链接即可解析并保存原画视频、高清原图与实况图，兼顾桌面浏览器、手机主屏幕 PWA 与苹果快捷指令。
</p>

- **在线前端入口**：https://jenmenxu-ctrl.github.io/puresave/

---

## 支持平台与媒体类型

| 平台 | 无水印原画视频 | 高清原图 / 图集 | 实况图（LIVE Photo） |
| :--- | :---: | :---: | :---: |
| **抖音 / TikTok** | 支持 | 支持 | 支持 |
| **小红书** | 支持 | 支持 | 支持 |
| **X (Twitter) / Instagram** | 支持 | 支持 | - |
| **得物 (Poizon) / 哔哩哔哩** | 支持 | 支持 | - |

---

## 核心特性

- **双形态即用**：既可以在手机主屏幕当作轻量网页工具随手贴链接，也能配合仓库根目录的 `PureSave.shortcut` 直接在 iPhone 分享菜单里一键触发提取。
- **本机 + 云端灵活部署**：内置 `server.js` 零重型依赖，支持本地一键开启 `cloudflared` 公网 HTTPS 隧道（`npm run tunnel`）或通过 `render.yaml` 直接部署上云。
- **纯净隐私优先**：不强迫登录账号、默认开启 `no-referrer` 策略，健康检查端点 `/api/status` 清晰直观。

---

## 快速启动（本地后端）

```bash
git clone https://github.com/jenmenxu-ctrl/puresave.git
cd puresave
npm install
npm start       # 启动本地服务（默认 http://localhost:3456）
```

如需给手机外网访问，可用自带穿透命令（需提前安装 `cloudflared`）：

```bash
npm run tunnel
```
