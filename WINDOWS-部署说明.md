# 人生重启 OS · Windows 服务器部署说明

## 最短操作

1. 把整个 `restart-os` 文件夹复制到 Windows 服务器，完整解压，不能只复制 `.bat`。
2. 右键 `start.bat`（与 `一键部署并启动.bat` 内容相同），选择“以管理员身份运行”。
3. 修正版直接使用 Windows 原生 Node.js，不需要 Wrangler 或 Docker。
4. 启动后，本机访问 `http://127.0.0.1:11155/`，公网访问 `http://服务器公网IP:11155/`。
5. 公网仍无法打开时，在云厂商控制台的安全组中放行入站 TCP `11155` 端口。

部署包已经包含构建产物和 `.env.local`，无需重新填写模型 Key。`.env.local` 内含真实 API Key、激活码和会话密钥，只能私下传到自己的服务器，不要发到群聊、网盘公开链接或代码仓库。

## 修复旧包报错后的操作

将 v0.9.6 修正版解压到新的目录，建议使用 `C:\restart-os`。不要把 macOS 上的 `node_modules` 复制过来，也不要在旧包中只替换 `.bat`。新目录自带原来的 API 配置和激活码，双击启动文件即可安装依赖并启动。

旧包在 Wrangler 迁移处出现 `write EOF`，该错误来自运行时启动失败。新包使用原生 Node.js 和 SQLite，首次启动会自动建立数据库。此前云端网站的用户档案仍在云端，并不会自动复制到这台新服务器。

## 两种运行方式

### Docker（推荐长期运行）

可选：电脑已安装并启动 Docker 时，也可以手动执行：

```powershell
docker compose up -d --build
```

服务会在后台持续运行，服务器重启后会自动恢复。数据保存在 Docker 卷 `restart_os_data` 中。查看日志：

```powershell
docker compose logs -f --tail=100
```

### Node.js（无需 Docker）

推荐 Node.js 24 LTS，也支持 22.16 或更新的 22.x。第一次会运行 `npm ci --include=dev --ignore-scripts` 安装依赖，自动执行 SQLite 数据库迁移，然后直接运行部署包内的 Node.js 生产构建。不会调用 Wrangler 或 workerd。Node 模式下不要关闭启动窗口，否则网站会停止。

如果 Node.js 未安装，从 <https://nodejs.org/> 安装 24 LTS，再重新运行批处理。

## 日常操作

- 启动或重新部署：`start.bat` / `一键部署并启动.bat`
- 查看端口状态：`status.bat` / `查看运行状态.bat`
- 停止网站：`stop.bat` / `停止网站.bat`

## 安全与备份

- 产品自身有激活码，但公网长期运营仍建议使用域名、HTTPS、反向代理和请求限流。
- 不要公开 `.env.local`；如果部署包误发给他人，应立即更换模型 API Key、激活码和会话密钥。
- Docker 模式升级前备份 `restart_os_data`；Node 模式备份项目中的 `data` 目录。这里包含用户档案和分析进度，升级时不要删除或覆盖。
- 当前部署包适用于单机首批测试，不是多实例集群方案。
