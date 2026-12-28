# 已部署网站只显示“正在载入个人系统”的修复

本修复包只包含两个运行文件，不包含或修改用户数据库、API Key和激活码。

1. 在服务器原来的启动窗口按 Ctrl+C，停止网站。
2. 解压本修复包，将其中 `restart-os` 内的 `scripts` 和 `server` 两个文件夹复制到原项目根目录，选择合并文件夹并覆盖同名文件。
3. 确认原项目新增 `server/windows-static-paths.mjs`，并已替换 `scripts/native-server.mjs`。
4. 在原项目目录重新运行原来的 `start.bat`。
5. 浏览器按 Ctrl+F5 强制刷新，再打开网站。

端口继续使用11155。不用重新安装依赖，不用重新填API，也不用重新做题。保留原来的 `data` 和 `.env.local`。

排查依据：首页与登录接口返回200，而CSS和JavaScript返回404。修复将Windows静态缓存中的反斜杠路径转换为网页URL使用的正斜杠。
