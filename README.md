# 한틈韩语 · Win + iPhone + iPad 三端离线 App（含免费云同步）

本目录已将全部样式脚本内联，**零外部 CDN 请求**，一套文件同时支持 **公司 Windows 电脑 + iPhone + iPad** 三端离线运行，并内置 **免费三端自动云同步（智能合并、互不覆盖）**。

## 第一步：部署一次，三端都能变成独立桌面 App
1. 把本文件夹拖到 [Netlify Drop](https://app.netlify.com/drop)（或 GitHub Pages / Cloudflare Pages），得到一个固定 HTTPS 网址。
2. 三端分别安装为独立 App：
   - **公司 Windows**：Chrome / Edge 打开网址 → 点击地址栏右侧的 **「安装应用」** 图标 → 生成桌面独立窗口（可按 `D` 一键切换极简笔记模式）。
   - **iPhone & iPad**：**自带 Safari** 打开同一个网址 → 分享 ⬆️ → **「添加到主屏幕」** → 打开一次后自动缓存本机，**断网/飞行模式也能用、永不过期**。

## 第二步：配置三端自动云同步（配一次即可，永久自动同步）
点击右上角 **「☁️ 云同步」** 或齿轮 ⚙️：
- **方式 A（推荐 · 零建表）：GitHub 私有 Gist**
  1. 在 GitHub → Settings → Developer settings → Personal access tokens (Tokens classic) 生成一个**只勾选 `gist` 权限**的 Token；
  2. 在第一台设备（如公司 Windows）选 **「GitHub 私有 Gist」** → 粘贴 Token（Gist ID 留空）→ 点 **「保存并立即同步」**，会自动创建一条私密 Gist；
  3. 点 **「复制三端配置码」**（生成 `HANTEUM_CFG:...`），发给自己的 iPhone / iPad，在另外两台设备的设置页粘贴点 **「粘贴导入 / 合并」**，从此三端全自动双向合并！
- **方式 B（国内网络/公司网直连稳）：Supabase 免费云库**
  - 注册免费 Supabase（选 Tokyo / Singapore 节点）→ 在 SQL Editor 执行设置弹窗里给出的 4 行建表 SQL → 填入 Project URL、anon key 和自定义同步名即可，同样支持一键生成 `HANTEUM_CFG:` 给手机和 iPad 导入。
- **方式 C（公司严格内网断外网备选）**：使用设置里的 **「离线同步码 (`HANTEUM2:`)」**，粘贴也会智能合并，不会覆盖另一端记录。
