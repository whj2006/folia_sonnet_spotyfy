# 旧版音乐广场的自建音源

这份说明适用于旧版 Folia。当前「音乐圣地」搜索直接使用内置音源。升级后，如果应用仍保存原服务地址，以前收藏的自建音源曲目可继续从原服务播放。

音源选择、搜索、播放和下载都在 Folia 内完成。服务负责调用 musicdl，并把结果和音频交给 Folia。它从 `musicdl 2.14.2` 的注册表载入 57 个客户端。部分客户端需要特定地区、授权或仍在维护的上游接口，曲目能否播放取决于来源。

## 在自己的电脑或服务器启动

使用 Python 3.12 或 3.13 单独安装依赖。在本仓库根目录执行：

```bash
python3 -m venv .venv
.venv/bin/python -m pip install 'musicdl==2.14.2' 'flask==3.1.3'
.venv/bin/python deploy/musicsquare/server.py --host 192.168.1.10 --port 8791
```

将示例 IP 换成这台电脑的局域网或 VPN 接口地址。手机从同一私有网络访问时，在 Folia 的旧版「搜索 → 音乐广场 → 服务地址」输入该地址，例如 `http://192.168.1.10:8791`。给自己的 APK 配置固定服务时，构建前可设置 `VITE_MUSIC_SQUARE_SERVER_URL`。服务端口应仅对你自己的设备开放。

自建 Folia 网页需要额外将网页的源加入服务的 `FOLIA_MUSIC_SQUARE_ORIGINS` 环境变量。多个源用逗号分隔。

服务重启、缓存被淘汰、音源链接过期或更换服务后，重新搜索可获取新的曲目和播放地址。部分音源只提供试听或无法直放的格式，结果会保留来源，保存按钮仅对可下载的音频显示。

Folia 的 APK 和仓库仅包含接入代码。musicdl 须另行安装，按其许可证和音乐平台条款使用。 [musicdl 项目与许可证](https://github.com/CharlesPikachu/musicdl)
