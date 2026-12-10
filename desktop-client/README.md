# 视感客服 Windows 客户端

Windows 10/11（x64）安装包。客户端以独立窗口访问 `https://kefu.shiganneibu.com`，使用原有账号与线上数据；需要联网。数据与网页端同步，不内置数据库或服务端密钥。安装向导可选择安装目录，会添加「视感客服」桌面和开始菜单快捷方式。

本地验证及打包：`npm ci`、`npm test`、`npm run dist:win`。安装包在 `dist/Shigan-Kefu-Setup.exe`。图标由 Windows 下的 `generate-icon.ps1` 生成，正式图标跟踪在仓库中。

主分支更改本目录会触发 GitHub Actions 构建和发布 `windows-client-v<version>`。发布升级版时要先提升 `package.json` 及锁文件的版本，再更新网页版登录页上的下载版本。当前安装包没有 Authenticode 签名，也没有内置自动更新；发布后通过 GitHub 提供 SHA-256 校验文件。网页功能更新仍由线上部署提供，无需重装客户端。
