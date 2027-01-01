# Jobs Inline Ask · 在代码里问一句

![Platform VS Code](https://img.shields.io/badge/platform-VS%20Code-2563eb) ![Type VSIX](https://img.shields.io/badge/type-VSIX-475569)

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、行尾提问示例](#product-capabilities)
- [二、接入和首次授权](#start)
- [三、提问方式](#questions)
- [四、网络和隐私](#privacy)
- [五、设置和常见问题](#help)
- [六、源码、构建和验证](#development)
  - [6.1、持续集成与版本发布](#ci-release)
- [七、模块与核心流程](#jobs-toc-heading-9)
- [八、依赖与运行条件](#jobs-toc-heading-10)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：140（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[逐端接入](./.接入示例/README.md) · [接入网页](./.接入示例/index.html) · [接口参考](./.接入示例/api.html)

Jobs Inline Ask 让你在 [**Visual Studio Code**](https://code.visualstudio.com) 里直接提问，把中文解释保留为代码注释。

- **支持平台**　[**MacOS**](https://www.apple.com/macos/) 和 [**Windows**](https://www.microsoft.com/windows/) 的桌面版 VS Code 稳定版 1.96.0 及以上。MacOS 已实测安装和问答，Windows 安装脚本已做隔离测试，原生双击待验。

## 一、<span id="product-capabilities">行尾提问示例</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- **GitHub Pages 官网**　[**https://jobskits.github.io/JobsInlineAsk/**](https://jobskits.github.io/JobsInlineAsk/)

- **[离线预览](./.官网/index.html)**　用 [**Three.js**](https://threejs.org/) 键盘试问整行或指定名称，预览、接受或取消示例注释。演示在浏览器本地运行，不调用模型。[数据库与版本](./.官网/index.html#databases) · [官网构建与发布](./.官网/README.md#pages)
- 行尾输入 `// ？？` 问整行，输入 `//trOr？` 或 `// AdaptiveTheme??` 问指定名称。
- 问号旁显示「请求中 · 3 秒 · Esc 取消」，秒数随等待时间更新。答案出现后按 `Tab` 写入，按 `Esc` 保留原文。
- **双击安装**。完整解压后进入 [部署](./部署/README.md)，按系统双击 [MacOS 入口](./部署/MacOS/【MacOS】双击安装（快捷入口）.command) 或 [WindowsOS 入口](./部署/WindowsOS/【WindowsOS】双击安装（快捷入口）.cmd)，回车确认。只需保留所用系统的文件夹，单独拷到另一台电脑也可使用。

```dart
Text(trOr(TrKeys.initializationFailed, 'Startup failed')), //trOr？
```

这个例子里的 `trOr` 是项目自定义的翻译函数。该项目的实现判断 `Get.locale == null`，简体中文翻译表中 `initializationFailed` 对应“启动失败”。在这个调用点，合理的注释如下。

```dart
Text(trOr(TrKeys.initializationFailed, 'Startup failed')), // trOr 在尚未设置语言时返回 Startup failed，否则通过 key.tr 取译文。
```

这里的备用值针对**语言尚未设置**。仅凭函数名无法判断缺少某个翻译键时的处理方式。插件会尝试查找项目内定义，查不到就标明推测。生成文字会有所不同。

[接入和首次授权](#start) · [提问方式](#questions) · [数据范围](#privacy) · [常见问题](#help) · [源码和测试](#development)

## 二、<span id="start">接入和首次授权</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

**安装 Jobs Inline Ask 1.0.1**

先准备 [**Visual Studio Code 稳定版**](https://code.visualstudio.com/download) 1.96.0 或更高版本。常规安装只需打开对应入口，按一次回车。无需自己复制终端命令。

| 系统 | 在部署目录双击 | 操作说明 |
| --- | --- | --- |
| MacOS | [【MacOS】双击安装（快捷入口）.command](./部署/MacOS/【MacOS】双击安装（快捷入口）.command) | [安装、检查和移除](./部署/MacOS/README.md) |
| WindowsOS | [【WindowsOS】双击安装（快捷入口）.cmd](./部署/WindowsOS/【WindowsOS】双击安装（快捷入口）.cmd) | [PowerShell 要求与排错](./部署/WindowsOS/README.md) |

- 每端安装器都内嵌相同的 VSIX 和发行清单，运行时核对 SHA-256、扩展标识及版本。首次安装和旧版升级均会回读版本，已装同版或更高版本时保留。
- 安装后检查 [**Codex**](https://openai.com/codex) CLI 和登录。已有可用 CLI 时无需安装 Node.js。未检测到 CLI 且机器已有 npm 时，可另按回车允许全局安装。没登录时可另按回车启动官方登录，选择 ChatGPT。输入其他内容后回车可跳过。
- 升级后，已有窗口可能仍运行旧代码。请先保存文件、结束调试，再在命令面板执行 `Developer: Reload Window`。已经写好的标记要右键选「解释当前行」，或重新输入最后一个问号。

**MacOS 安装流程**

```mermaid
flowchart TD
  M["双击 .command"] --> A{"回车确认？"}
  A -->|否| X["取消"]
  A -->|是| B{"校验 VSIX 和 VS Code"}
  B -->|失败| F["补全安装包或升级编辑器"]
  B -->|通过| C["安装或保留新版并检查版本"]
  C --> D{"CLI 和登录可用？"}
  D -->|是| G["输入行尾标记试用"]
  D -->|否| H["可选安装 CLI 或登录后再检查"]
```

**WindowsOS 安装流程**

```mermaid
flowchart TD
  W["双击 .cmd"] --> A{"PowerShell 能加载安装器？"}
  A -->|否| X["检查本机策略或用 VSIX 安装"]
  A -->|是| B["回车确认后检查安装包和编辑器"]
  B --> C{"扩展已达到目标版本？"}
  C -->|是| D["保留现有版本"]
  C -->|否| E["安装并回读版本"]
  D --> F["检查 codex.exe 与登录"]
  E --> F
  F --> G["就绪后试用，缺项按提示补齐"]
```

**首次使用**

- 在 [**Visual Studio Code**](https://code.visualstudio.com) 打开受信任的本地项目，确认编辑器右下角显示正确的语言，例如 Dart。打开文件夹可以让语言服务定位跨文件定义。
- MacOS 按 `⇧⌘P`，WindowsOS 按 `Ctrl+Shift+P`，搜索 `Jobs Inline Ask`，运行「检查 Codex 连接」。这一步只查程序、基础参数和登录状态。要验证联网，请用下面的公开小例子试一次。
- 在代码行末输入 `//trOr？` 或 `// ??`，停顿约 0.6 秒，让光标留在问号后。已经写好的标记可以在该行右键选择「解释当前行」。
- 首次弹窗选「仅这一次」或「允许此工作区」。只有工作区内的本地文件可以记住授权。取消会保留原注释，不发送代码。
- 若出现本机代理选择，当前 Mac 建议选「沿用系统代理」。本机测试中，仅继承原环境时连接超时。沿用已开启的本机代理后实连成功。详情见[网络和隐私](#privacy)。
- 问号旁和状态栏会显示「请求中」及已等待秒数。请求失败时，行尾会显示原因和重试入口。等灰字出现再按 `Tab`，或点击状态栏的接受按钮。悬停在问号或状态栏上可读完整答案。按 `Esc`、移动光标、改动文件或切走编辑器会取消。接受后按 `⌘Z` 或 `Ctrl+Z` 可撤销，是否保存由编辑器决定。

**可以安全试用的示例**

在新建的 Dart 文件里输入下面这行，最后再手动敲上 ` // ？？`。整段多行粘贴不会触发请求。

```dart
final name = user?.name ?? '游客';
```

预期解释是“读取用户名称，用户或名称为空时使用‘游客’”。代码里的 `??` 运算符会保留。

**无法运行脚本时**

打开扩展面板（MacOS 按 `⇧⌘X`，WindowsOS 按 `Ctrl+Shift+X`），点击「…」→「从 VSIX 安装」，选择下载包内的 `.发布包/JobsInlineAsk.vsix`。没有可用的 CLI 时按[官方说明](https://developers.openai.com/codex/cli/)安装并登录。扩展不要求粘贴 Token 或 API Key。

扩展先看用户指定的 CLI 绝对路径，再找 PATH、常见安装目录及 OpenAI 官方扩展内的 CLI。WindowsOS 还会查找 npm 对应的原生 `codex.exe`。侧栏聊天与 CLI 登录状态可能不同。插件不直接读取或保管登录凭证。

## 三、<span id="questions">提问方式</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

| 你写的注释 | 解释对象 | 用途 |
| --- | --- | --- |
| `// ??`、`// ？？` 或 `// ? ?` | 这一行 | 用一句中文说清作用 |
| `// ???` 或 `// ？？？` | 这一行和少量上文 | 解释步骤、参数和返回值 |
| `//trOr？`、`// trOr?` 或 `// AdaptiveTheme??` | 指定名称 | 解释函数或变量，尽可能结合定义 |
| `// TrKeys.initializationFailed？` | 点号分隔的名称 | 定位最后一段成员 |
| `// why` | 写法 | 解释可能的设计原因 |
| `// bug` | 潜在问题 | 说明可能出错的条件，不自动修复 |

标记需独占注释正文，前后空格可选。名称支持英文字母、下划线、美元符号、后续数字和点号，名称后可接一至三个半角或全角问号，均只解释这个名称。问号之间允许空格。若注释单独占一行，解释紧邻的上一行，答案写在注释所在行。上一行为空时不会跨行猜测。

```dart
Text(trOr(TrKeys.initializationFailed, 'Startup failed')),
//trOr？
```

| 注释符号 | 支持的编辑器语言 |
| --- | --- |
| `//` | Dart、Swift、Objective-C / C++、JavaScript / React、TypeScript / React、Java、Kotlin、C / C++、CUDA C++、C#、Go、Rust、Scala、Groovy、PHP、JSON with Comments |
| `#` | Python、Shell Script、Ruby、PowerShell、YAML、R、Perl |
| `--` | SQL、MySQL、pgsql、postgresql、Lua。MySQL 的双横线后要有空格 |

单行扫描会跳过常见字符串和已有注释。跨行字符串、模板、嵌入式语言和复杂块注释可能被误判。请核对预览后再接受。不要在敏感文件里测试。

## 四、<span id="privacy">网络和隐私</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

**发送前先看范围。** 通过 CLI 发起的请求会消耗当前账号的额度。插件构造的提问包含语言、目标代码和少量上文，按名称提问还可能附带名称及工作区内定义片段。默认不把项目路径、整份源文件或其他打开的标签页交给模型。

| 数据 | 限制 |
| --- | --- |
| 目标代码 | 行尾标记所在行最多 2,400 个 UTF-16 单元。独立提问时，紧邻的上一行是目标代码 |
| 上文 | 默认 2 行，可改为 0–8 行，合计最多 1,600 个 UTF-16 单元 |
| 定义 | 仅按名称提问时查询。等待语言服务最多约 2.2 秒，取同一工作区文件夹内的唯一定义，最多 12 行和 1,200 个 UTF-16 单元 |
| 结果 | 只接受单行中文注释，正文上限 420 个 UTF-16 单元。不会替换业务代码或自动保存 |
| 日志 | 「查看 → 输出 → Jobs Inline Ask」记录请求编号、网络模式、退出状态和错误类别，不主动输出提示正文、模型答案、密钥或代理地址 |

- 扩展仅在本机受信任的工作区或符合条件的未命名文档中运行。不支持远程开发窗口或浏览器版。符号定义依靠[内置定义查询接口](https://code.visualstudio.com/api/references/commands)，不递归搜索仓库。多结果、跨工作区、目标文件过大、跳到外部依赖或语言服务未就绪时会退回调用点推测。
- 对常见私钥、令牌、密码赋值做启发式拦截，无法保证识别所有敏感数据。设置上文为 0 仍可能发送符号定义。保密内容请关闭自动触发，且不要手动提交。
- 每次请求在临时目录使用 [**Codex 非交互模式**](https://learn.chatgpt.com/docs/non-interactive-mode)，走标准输入、只读沙箱和临时会话，关闭命令执行、浏览、插件等能力，跳过用户 `config.toml`。CLI 仍负责身份认证，可能加载全局指令。`--ephemeral` 限制本地会话文件，服务端数据处理遵循登录账户适用的政策。
- MacOS 若已开启指向本机回环地址的 HTTPS 代理且进程没有显式代理变量，可选「沿用系统代理」。这会改变本次 CLI 子进程的网络路径，请求经现有代理转发，代理异常可能令请求中断。「仅继承原环境」不额外注入代理变量。原有变量即使为空也保留。
- `Esc` 可中止当前请求，子进程退出即结束本次代理注入。不更改系统网络或终端配置。命令面板「重置授权」会终止当前任务、清除该工作区的授权和代理选择。已发送的请求无法撤回。

## 五、<span id="help">设置和常见问题</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

按 `⌘,` 或 `Ctrl+,` 搜索 `@ext:JobsKits.jobs-inline-ask`。以下四项在用户设置中维护。

| 设置 | 默认值 | 作用 |
| --- | --- | --- |
| `jobsInlineAsk.auto` | `true` | 「暂停自动解释」和「恢复自动解释」修改这一项，对当前配置的所有工作区生效。暂停时仍可手动解释 |
| `jobsInlineAsk.contextLines` | `2` | 目标代码之前的行数 |
| `jobsInlineAsk.cliPath` | 空字符串 | 可指定可信 CLI 的绝对路径，不能附带参数。MacOS 可用 `command -v codex`，WindowsOS 请指定原生 `codex.exe` |
| `jobsInlineAsk.model` | 空字符串 | 使用 CLI 内置默认模型。需要指定时，填写当前账号可用且支持低推理强度的模型名 |

| 现象 | 处理方法 |
| --- | --- |
| 看不到命令 | 确认扩展已在当前配置中启用，目录受信任。若刚装完且正在调试，等调试结束后再执行 `Developer: Reload Window` |
| 输完没反应 | 检查右下角语言、自动解释开关和光标位置。打开已有标记、撤销、多行粘贴、多个光标不会自动发送。保留标记，运行「解释当前行」 |
| 只有推测 | 在代码中的名称上按 `F12` 试跳定义。对 Dart 工程，检查 Dart 扩展、项目根目录和分析服务。外部依赖的定义不会送出 |
| 提示登录失败或 CLI 太旧 | 用相同可执行文件执行 `codex login status` 和 `codex exec --help`。检查是否支持 `--ignore-user-config`、`--ephemeral` 等参数，必要时升级 CLI |
| 检查通过但没回答 | 检查不请求模型。实际请求最长等待 90 秒。可检查网络、模型权限和额度，执行「重置授权」重新选路，再手动重试 |
| 灰字太长，或 Tab 被其他补全占用 | 悬停在标记或状态栏看全文。点击状态栏确认，或执行「接受注释」。灰字还没出现时 Tab 仍是编辑器原有操作 |
| 想卸载 | 先运行「重置授权」，再从扩展面板卸载，或执行 `code --uninstall-extension JobsKits.jobs-inline-ask`。已接受的注释保留在自己的文件里 |

## 六、<span id="development">源码、构建和验证</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

[插件说明](./项目代码/VSCode/README.md) · [接入示例](./.接入示例/README.md) · [离线测试](./.测试/VSCode/README.md) · [双端安装说明](./部署/README.md) · [安装器回归](./.测试/安装/README.md) · [需求与范围](./.需求/README.md) · [资产盘点与实测](./.项目相关报告/资产盘点.md)

从解压后的工程根目录进入插件工程，用本机 Node.js 和 npm 运行。测试使用内置测试框架，不联网。打包命令通过 npm 获取固定版 `@vscode/vsce`，生成 `.发布包/JobsInlineAsk.vsix` 供手动安装，同时将 VSIX、标识、版本和校验值写入两端安装脚本。开发调试时在编辑器中单独打开 `项目代码/VSCode`，按 `F5`。

```shell
cd "项目代码/VSCode"
npm test
npm run package
```

2026-12-15 按 1.0.1 源码清点，7 个运行时 JS 文件共 977 行，6 个插件测试文件、45 项测试。插件提供 7 个命令、4 项设置、2 个条件快捷键、10 组界面语言。沿用编辑器界面，无独立页面、自建后端或运行时 npm 依赖。外部能力依赖 CLI 和语言服务，版本变化或未登录可能影响可用性。

MacOS 已实测桌面版安装与升级，Dart 语言服务跨文件定位及模型请求已分别实测。WindowsOS 安装脚本已在 MacOS 的 PowerShell 7.7.1 跑过隔离测试，原生 Windows 双击与模型连接待核。详见[验证记录](./.项目相关报告/资产盘点.md#verification)。

### 6.1、<span id="ci-release">持续集成与版本发布</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- 推送到 `main` 后，[Pages 工作流](./.github/workflows/Pages.yml)调用 [CI](./.github/workflows/CI.yml) 验收双端安装包，用同一提交的安装包构建官网。浏览器测试通过后自动发布到 [**GitHub Pages**](https://pages.github.com/)。首次启用和手动重发见[官网说明](./.官网/README.md#pages)。
- 其他分支推送、拉取请求和手动运行 CI 只执行插件回归、行尾解析压测及双端安装器测试。MacOS 和 Windows 分别内嵌本次新生成的 VSIX，旧安装包不参与打包。

[Release 工作流](./.github/workflows/Release.yml) 在推送版本标签（如 `v1.2.3`）或手动指定同一提交的已有标签时调用完整 CI。所有检查通过后核对双端安装包 `JobsInlineAsk-installers.zip`，生成 `SHA256SUMS` 和 GitHub Release 草稿，待人工发布。详见[分发与验收](./.github/Distribution/README.md)。

## <span id="jobs-toc-heading-9" data-jobs-toc="v2">七、模块与核心流程 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

```mermaid
flowchart LR
  A["编辑器行尾标记"] --> B["解析标记与授权检查"]
  B --> C["截取有限上下文"]
  C -->|指定名称| D["查询项目内定义"]
  D --> E["本机 CLI"]
  C -->|整行| E
  E --> F["模型生成解释"]
  F --> G["复核文档和光标"]
  G --> H["行尾预览"]
  H -->|Tab| I["替换提问标记"]
  H -->|Esc| J["取消，保留原文"]
```

没有独立后端。工作区只保留授权和网络选择。请求中状态、答案与计时器保存在内存中，不把进度提示写入源码。触发失败时保留标记，可在原行重试。

## <span id="jobs-toc-heading-10" data-jobs-toc="v2">八、依赖与运行条件 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

| 工具 | 要求或验证版本 | 用途和依据 |
| --- | --- | --- |
| [**Visual Studio Code**](https://code.visualstudio.com) | 最低 1.96.0，实测 1.150.0 | [扩展声明](./项目代码/VSCode/package.json)与[安装接口](https://code.visualstudio.com/docs/configure/command-line) |
| [**Codex CLI**](https://developers.openai.com/codex/cli/) | 实测 0.177.4，安装目标未锁版 | 检查临时会话及忽略配置能力，实际模型访问还依赖网络、账号和额度 |
| Dart Code | 实测 3.148.0，可选 | 名称定位由当前语言服务提供 |
| MacOS 系统工具 | arm64 实测 | zsh、plutil、unzip、shasum，详见 [MacOS 说明](./部署/MacOS/README.md) |
| Windows PowerShell | 5.1 起 | [WindowsOS 安装实现](./部署/WindowsOS/Install.ps1)，用户无须额外安装 PowerShell 7 |
| [**Node.js**](https://nodejs.org) 与 npm | 实测 26.15.0 和 11.21.3 | 运行源码测试、重新构建，或可选安装 CLI |
| [**vsce**](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) | 构建锁定 4.1.1 | 生成 VSIX，仅开发者打包时使用 |

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
