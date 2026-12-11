# Folia Sonnet 安卓版 · Spotify 双模式

这是 Folia Sonnet 的社区分支，支持在安卓上控制 Spotify Connect，也可以跟随同一部手机上的 Spotify 播放来显示歌词。你可以查看全屏歌词、浏览海报墙，也可以播放本地音乐。 [上游项目 Folia-CE](https://github.com/Folia-CE/folia-sonnet)

## 上游项目

Folia-CE 的 Sonnet 仓库已停止维护。它推荐新用户使用 [Folia Lite](https://github.com/furry-maimai-fork/folia-lite)。Lite 读取安卓系统媒体会话，跟随其他应用播放来显示歌词。本分支还提供 Spotify Connect 控制、播放队列海报墙和本地音乐播放。

[Folia Major](https://github.com/chthollyphile/folia-major) 是 Folia 的主项目。

## 下载 APK

**0.7.30.4** 测试版适用于 ARM64 安卓设备，可以覆盖安装在使用相同签名的本分支旧版上。下文的功能与操作说明以该测试包为准。

**[下载安卓 ARM64 APK](https://github.com/whj2006/folia_sonnet_spotyfy/releases/download/android-v0.7.30.4/Folia-Android-Spotify-0.7.30.4-arm64.apk)** · [发布说明](https://github.com/whj2006/folia_sonnet_spotyfy/releases/tag/android-v0.7.30.4)

[APK 对应源码](https://github.com/whj2006/folia_sonnet_spotyfy/releases/download/android-v0.7.30.4/Folia-Android-Spotify-0.7.30.4-source.tar.gz) · [此版本的许可证](https://github.com/whj2006/folia_sonnet_spotyfy/blob/android-v0.7.30.4/LICENSE)

## 安卓更新

已安装 0.7.30.0 到 0.7.30.3 的用户可在启动应用时检查更新，也可以到「设置 → 帮助 → 版本更新」手动检查和下载。还没有本仓库更新入口的旧版可从上面的链接手动覆盖安装一次。下载完成后，点「立即安装」并在 Android 系统安装器里确认。 [本仓库发布页](https://github.com/whj2006/folia_sonnet_spotyfy/releases)

后续发布时，请使用与当前 APK 相同的签名，递增版本号与安卓版本码，将 ARM64 APK 上传到本仓库的 `android-v<版本号>` 发布。文件名以 `-arm64.apk` 结尾，标签内的版本号与 APK 一致。应用只提示比当前安装版本更新的发布。

## 当前功能

| 功能 | 使用方式 |
| --- | --- |
| Spotify 会员模式 | 使用 Spotify Connect，在海报墙或歌词页操作播放、暂停、切歌和进度，并自动匹配歌词。 |
| Spotify 跟随本机 | 跟随同一部安卓手机上的 Spotify 曲目和进度。免费账号也能用。从首页或海报墙直接打开歌词页，支持自动或手动匹配歌词，也可在 Folia 内暂停、继续播放和切歌。 |
| 普通搜索与音源设置 | 在搜索页选择网易云音乐、QQ 音乐、酷狗、YouTube Music 等已配置的平台。访客搜索和播放权限以各平台为准。在「设置 → 音源」可启用或停用平台，支持免登录匹配的音源可选「只用于匹配」。 |
| 歌词翻译与字幕 | 在「设置 → 歌词 → 字幕」选择底部字幕的行数及内容、调整大小和背景，也可设置支持独立副字幕的歌词样式。翻译和罗马音来自当前歌词。 |
| 本地音乐与歌词 | 从设备导入音频，或在本地曲库扫描音乐。可查看全屏歌词和海报墙，播放本地文件时可用本地歌词或在线匹配。 |
| Folia 歌单 | 收藏在线、本地和 Navidrome 歌曲，整张转存平台歌单并从原歌单更新，支持歌单文件备份。 |
| Navidrome | 连接自己的音乐服务器，搜索和播放曲库歌曲，并把它们加入 Folia 歌单。 |
| 模组市场 | 浏览官方目录和 Awesome-Folia 项目，安装兼容的模组。 |

## Spotify 配置

可在「选择账户 → Spotify」图标下方切换模式，也可在「设置 → 连接与集成 → Spotify 播放」调整。两处共用一个设置，默认使用会员模式。

### 会员模式 · Spotify Connect

需要 Spotify Premium 账号和可用的 Spotify Connect 设备。

1. 创建一个启用 **Web API** 的应用，将 `http://127.0.0.1:5588/login` 添加为重定向 URI。如果应用处于开发模式，请把要使用的 Spotify 账号加入允许列表。 [Spotify 开发者后台](https://developer.spotify.com/dashboard)
2. 在 Folia 里选择 Spotify，填写 **Client ID**，并在浏览器中完成授权。登录会话保存在设备上，重新打开 Folia 时可恢复。
3. 用同一个账号在 Spotify 应用或其他 Spotify Connect 设备上先播放一首歌。回到 Folia 选歌后，可在海报墙或歌词页操作播放。

声音由 Spotify Connect 设备播放。Folia 显示正在播放的曲目并查找同步歌词。从 Spotify 切到已交给它的队列中的下一首时，Folia 会更新歌名和歌词。 [LRCLIB 歌词来源](https://lrclib.net/)

### 跟随本机

1. 在 Folia 选择「跟随本机」，按提示在 Android 系统设置里允许 Folia 访问通知。
2. 在同一部手机的 Spotify 应用里播放音乐。Spotify 免费账号也可使用。
3. 回到 Folia，点首页或海报墙左下方的「Spotify 歌词」。Folia 会跟随当前曲目和播放进度，切歌时重新匹配。

「设置 → 连接与集成 → Spotify 播放」里有「自动匹配歌词」和「歌词匹配优先级」，与「歌词」页面共用。自动匹配默认开启，会按歌曲信息查询 Folia 的歌词来源和 LRCLIB。也可在 Spotify 设置里用「导入 LRC」为当前歌曲添加自己的时间轴歌词，导入的歌词会优先显示。

歌词页的播放面板里，打开「歌词」可以选歌词来源、在线匹配、导入或导出歌词，并为当前歌曲调整时间轴偏移。全局时间偏移会与单曲偏移叠加。

打开「控制」可以暂停、继续播放、上一首或下一首。按钮按 Spotify 当前提供的操作启用。Spotify 负责播放声音和发布系统媒体卡片。

## Folia 歌单与模组市场

在搜索结果或歌曲菜单里选择「收藏到歌单」。在线、本地和 Navidrome 歌曲可以放在同一张 Folia 歌单中，继续使用各自的音源播放。保存后可从「本地 → Folia 歌单」打开。

平台歌单或专辑详情提供「整张转存到 Folia」。打开转存副本后，点「从原歌单更新」可以补入新增歌曲并同步原曲目顺序。重复曲目只收一次，手动加入的歌和已保存的旧曲目都会保留。

混合歌单可使用 Folia JSON 备份。导出的文件包含曲目信息与来源。换设备后，Navidrome 歌曲需要连接到原来的服务器，第一次从文件记载的原歌单更新时会显示确认窗口。纯本地歌单仍使用 M3U8。

安卓模组市场使用 Folia 官方目录，支持按类别浏览、查看 Awesome-Folia 项目与兼容性。安装市场内的模组时会核验包的身份、版本、签名和摘要。需要 Folium 2 的模组须使用支持该接口的宿主。

## 贡献者与许可证

本分支的代码依据 **GNU Affero General Public License v3.0（AGPL-3.0）** 分发。 [许可证全文](LICENSE)

重新分发 APK 时，请按许可证第 6 条向接收者提供许可证副本及获取对应源码的途径，包括编译所需的文件。

感谢上游项目与社区的贡献。 [贡献者名单](CONTRIBUTORS.md)

<details>
<summary>上游项目说明</summary>

## Folia-Sonnet

将 Folia 打包到 Android 平台的实验性项目。它不是官方 Android 客户端，也不代表 Folia 主项目的移动端计划；本仓库版本基于 **Folia-major 0.7.29**（社区版 `0.7.29.2`），仓库地址 [Folia-CE/folia-sonnet](https://github.com/Folia-CE/folia-sonnet)。

> [!IMPORTANT]  
> **装上去就能用，不需要自建后端。**
>
> 本版本已内置**本地登录**：网易云、QQ 音乐（QQ 扫码与微信扫码）、酷狗的接口代码都打进了包里，  
> 由 Android 原生桥（OkHttp + 系统 Cookie 罐）直接代发请求。扫码登录后，搜索、歌单、歌词、封面、  
> 播放地址全部由 App 自己向官方服务器取，**不经过任何第三方中转服务器**。
>
> 源码本身不含任何内置的第三方后端地址。未配置可选的 AI 主题服务时，只有 AI 主题生成与少量歌词  
> 代理不可用，听歌、歌词、封面、本地音乐等其余功能不受影响。

## 项目简介

Folia 是一个以全屏沉浸式歌词播放为核心的在线音乐播放器，支持网易云、QQ 音乐、酷狗、汽水音乐、Navidrome  
与本地音乐库，通过智能歌词匹配、AI 生成配色主题以及多种全屏歌词动画提供独特的听歌体验。

这个仓库做的是同一套 Web 代码的 Android 容器（Capacitor），并补齐移动 / 壁纸场景才需要的那部分：

| 模块        | 说明                                                                 |
| --------- | ------------------------------------------------------------------ |
| 本地登录      | 内置接口代码 + 原生桥，扫码登录三家平台，不依赖任何自建后端。                                   |
| 动态歌词壁纸    | 可作为系统动态壁纸运行；「跟随」模式下壁纸画的就是播放页那套可视化。背景支持模糊封面 / 主题色 / 自选图片 / 自选视频。    |
| 可视化叠层     | 壁纸之上的一层 WebView，跑的是播放页同一个渲染器，画面与播放页一致。                             |
| 音乐锁屏      | 锁屏界面上也挂同一层叠层，与桌面叠层完全一致；底部控制条自上有退出（ˇ）/ 封面 / 歌名 / 进度条 / 上一首·播放暂停·下一首，也可设成「只在锁屏上出现」。 |
| 原生锁屏歌词    | ColorOS 16+ 上把歌词写进 `MediaMetadata["lyricInfo"]`，交给系统锁屏 / AOD 原生渲染。 |
| 安全区避让     | 挖孔 / 状态栏 / 底部导航栏由原生算好写进 `--folia-safe-area-*`，只挪落在里面的控件，背景照旧铺到边。 |
| 刘海 / 挖孔适配 | 清掉系统垫给 decor 的 cutout padding，沉浸式下不再留黑边。                           |
| 状态栏歌词     | 与 Lyricon 同步：换歌、播放暂停、拖动跳变、转屏等事件推送，段内推进归原生。                         |
| 前台播放      | 前台服务 + 媒体通知，通知栏 / 锁屏 / 耳机按键的控制回到 App。                              |
| 播放时保持常亮   | 可选开关：只在播放中钉住屏幕，暂停 / 退到后台立刻交还给系统。                                   |
| 模组系统（Node 宿主） | 模组在手机上跑在 APK 内置的 Node.js 运行时里（`folia-node` assets + libnode），桌面版能装的 Folium 模组这里也能装。 |
| 原生分析模型    | 智能动感模式的两个分析模型（拍点 `beat_this`、分轨 `htdemucs`）在原生侧跑 onnxruntime：熄屏、后台切歌都不断，分析的峰值负载也压得住。 |
| 内置释出策略    | 原生库压缩进 APK（`jniLibs.useLegacyPackaging`），整包从 266MB 降到约 196MB；代价是安装时系统解压，占用比下载大。 |
| AI 歌词动画导演  | 由 AI 按歌曲挑动画样式并调参，只对**上游自带**的样式开放；本仓库自加的与模组投稿的一律锁定，避免 AI 选到预期之外的画面。 |

上游 Folia 本身具备的能力：

| 模块             | 说明                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------ |
| 在线搜索与播放        | 搜索歌曲、歌手或专辑后即可播放，并自动加载相关封面与歌词。                                                              |
| 本地音乐支持         | 可导入本地音频文件，在本地保存索引信息，不上传文件内容。                                                               |
| 智能歌词匹配         | 本地歌曲可自动匹配在线歌词与封面，也支持手动修正匹配结果。                                                              |
| 本地歌词文件识别       | 自动加载同目录同名 `.lrc`、`.vtt`、`.ttml`、`.qrc`、`.yrc`、`.krc` 歌词文件，或内嵌 LRC 歌词；适配 LDDC 生成的增强型逐字歌词格式。 |
| Now Playing 接入 | 通过本机 [Now Playing](https://github.com/Widdit/now-playing-service/) 服务接入外部播放器的歌曲、时间轴与歌词信息。  |
| AI 主题生成        | 基于歌曲情绪与歌词内容生成沉浸式背景与视觉参数。                                                                   |
| 多端体验           | 提供 Web 部署方式，同时支持桌面端打包分发。                                                                   |
| 模组系统（实验性）      | 桌面版可通过 Folium 模组添加歌词动画、背景、播放页图层、命令等，详见 [模组开发与贡献指南](docs/folium/contributing.md)。           |

## 参考项目

本仓库站在这些项目之上，按来源分别对应上游主线、Web 版本、原生歌词协议、移动端适配参考，以及 Android 上 YouTube Music 登录那一套的移植出处：

| 项目                                                                                                | 关系                                                                              |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [chthollyphile/folia-major](https://github.com/chthollyphile/folia-major)                         | Folia 主线仓库。本分支基于 Sonnet 的安卓版本，按需移植主线改进。                                    |
| [Folia-CE/folia-sonnet](https://github.com/Folia-CE/folia-sonnet)                                 | Folia Sonnet 安卓上游。Android 容器和 Sonnet 社区改动来自这里。                    |
| [chthollyphile/folia-sonnet](https://github.com/chthollyphile/folia-sonnet)                       | Folia 的 Web / 桌面版本，本仓库最初 fork 自它。                                                |
| [2706521883-lgtm/folia-qishui](https://github.com/2706521883-lgtm/folia-qishui)                   | 「汽水音乐」在线音源最先由它接入 Folia；**上游主线现已内置汽水**，本仓库跟随上游拿到这一音源（协议层、签名宿主与音频解密的原实现出自该项目）。 |
| [Andrea-lyz/ColorOS-Live-Lyrics-Bridge](https://github.com/Andrea-lyz/ColorOS-Live-Lyrics-Bridge) | ColorOS 原生锁屏歌词（「媒体与播放」歌词页）的桥接协议参考。原生锁屏歌词那部分按它的协议写 `MediaMetadata["lyricInfo"]`。 |
| [RemnantCloudGodofWar/folia-android](https://github.com/RemnantCloudGodofWar/folia-android)       | 同为 Folia 的 Android 化尝试，手机适配（紧凑布局、竖屏 / 横屏）与 AI 主题等做法参考了它。                        |
| [EasonLai96/folia-major](https://github.com/EasonLai96/folia-major)                               | Android 上 YouTube Music 的真账号登录整套来自它的 [`android-v23`](https://github.com/EasonLai96/folia-major/releases/tag/android-v23) 版本：原生登录 Activity、Android Keystore 加密的会话持久化、secure-only Cookie 的签名与 canonical Origin 修复，以及 BotGuard poToken 加整首下载的音频路线。 |
| [LBEILC/RhineLabUI](https://github.com/LBEILC/RhineLabUI)                                         | 莱茵生命终端界面的复刻（Three.js 三维档案阵列）。播放页的玻璃质感叠层、档案式排版与滚动数字 / 滚动标题等动效细节参考了它的设计与实现。 |
| [maimai993/koishi-plugin-kkk](https://github.com/maimai993/koishi-plugin-kkk)                     | 同作者的多平台短视频 / 图文解析与动态推送插件。B 站内容解析（BV 号识别、视频信息、封面与作者字段）的取数思路参考了它。 |
| [852wa/JIZURA](https://github.com/852wa/JIZURA)                                                   | 歌词 PV 自動構成ツール：逐字歌词动画的表达方式（拍点对齐、逐字入场 / 退场、滚动文字、按 seed 变化的自动排版）在歌词动效调优时参考。 |
| [Timingyyds/Mineradio-Android](https://github.com/Timingyyds/Mineradio-Android)                   | 同类 Android 音乐客户端（横屏 H5 + Kotlin 壳 + Node.js 桥接 + Native C++）。把 Node.js 运行时打进 APK 的 assets 布局、H5 界面加密装载与原生桥的分层方式参考了它的结构。 |

## Android 上的 YouTube Music

桌面端那几家的登录在本机能做的事，手机上不一定成立；YouTube Music 这一家现在是手机上的独一份：

- 登录只能走 Google 的 cookie（YouTube 没给 YouTube Music 的 OAuth），所以由原生的一座登录 Activity（`android/app` 的 `YtmSignInActivity.java`）装自己的 WebView，登录完把 cookie 交回来。
- **公开歌曲搜索可用访客模式**，不会使用 Google 账号的 Cookie。播放、账户历史等操作仍需登录。会话验证后用 Android Keystore 加密保存，冷启动时会向 YouTube 确认会话状态。
- 手机上行得通的：搜索、歌词、专辑、歌手、公开歌单与电台（`mix`）、播放（BotGuard 来源证明令牌 + 整首下载进缓存目录）。
- 手机上**不支持**的：个人曲库、推荐 / 用户专辑、收藏与歌单增删、歌曲的红心。这些在界面上会直接说不支持，不返回一个空列表假装没有。
- 已知限制：Google 可能拒绝「嵌在 App 里的浏览器」登录（页面会显示 Google 自己的提示），那种情况下没有别的退路。各处第三方协议来源记在 [`src/services/onlineMusic/UPSTREAMS.md`](src/services/onlineMusic/UPSTREAMS.md)。

## 汽水音乐音源

「汽水音乐」在线音源最先由 [2706521883-lgtm/folia-qishui](https://github.com/2706521883-lgtm/folia-qishui) 接入 Folia，**上游主线现已内置这一音源**，本仓库跟随上游获得它与网易云、QQ 音乐、酷狗、波点、YouTube Music 并列的完整能力：

- 搜索、歌单、专辑、歌手、播放、歌词、扫码登录、我的喜欢、歌单收藏。
- 封面右下角会显示汽水音乐 App 图标；「全部平台」合并视图也会把它算进去。
- 桌面端通过 Electron 主进程内的隐藏窗口调用汽水官方签名组件（`bdms.node` / `metasecml.dll`）生成请求签名；加密音频由本机 `127.0.0.1` 随机端口代理解密后交给播放器。
- **Android 端暂不可用**：汽水音乐的签名依赖 Windows 原生模块，Android 容器没有等效环境；在手机上选择「汽水音乐」会显示「需要桌面应用」。

> 注意：`electron/qishui/qishui-auth-v6/` 下的 `bdms.node` 与 `metasecml.dll` 来自汽水音乐官方客户端的 Web 安全组件，仅用于生成请求签名；它们随 folia-qishui 仓库以 AGPL-3.0 分发，版权归字节跳动与汽水音乐所有。

## Android 上的 Spotify

本分支的登录步骤和播放方式见本页上方的 [Spotify 配置](#spotify-配置)。

## 范围与限制

- Android 容器基于 Capacitor。Android Auto 和应用商店发布暂未纳入此分支。
- 音乐锁屏注册的是真正的锁屏页面（Activity），部分 ROM 会拦「后台弹出界面」，需要在系统设置里  
  给本应用开「锁屏显示」；那种机型上该项无效。
- 原生锁屏歌词只在 ColorOS 16+ 上生效，由 ROM 决定是否渲染，别的机型上是空操作。
- 本仓库是非官方实验项目，不保证跟随 Folia-major 主仓库更新；请自行 fork、审计并维护你的副本。
- 在线音乐、歌词、封面及其他第三方内容的版权归相应权利人所有。请遵守所在地法律及服务条款，并通过官方渠道支持正版内容。

## 贡献者

感谢所有为本项目进行 Issue 提交、Bug 报告、想法建议、测试与代码编写的贡献者，均依据 all-contributors 规范进行统计

由于列表过长，贡献记录请见 [贡献者名单](CONTRIBUTORS.md)。

## 法律与免责声明

本项目在 AI 的广泛协助下开发，因此仍可能存在细微或不易察觉的问题。若给你带来不便，敬请理解。

本项目主要用于展示播放动效、界面设计与相关工程实现。源代码的使用、修改与分发遵循下方列出的许可证。

请始终尊重数字版权，并在条件允许时通过官方平台支持正版音乐。

## 许可证

本项目基于 [AGPL-3.0](LICENSE) 许可证开源。使用、修改或分发前请阅读许可证全文。

</details>
