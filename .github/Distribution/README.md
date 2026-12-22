# JobsInlineAsk｜分发与验收

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、交付物与使用](#usage)
- [二、从源码验收](#verify)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：18（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

从[官网](https://jobskits.github.io/JobsInlineAsk/)下载时，按安装指南中的 SHA-256 核对 ZIP。从 Release 下载时，使用同一版本的 `SHA256SUMS`。校验通过后完整解压到新目录。

## 一、<span id="usage">交付物与使用</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- 推送 `main` 时，Pages 复用本次 CI 验收通过的双端安装包，重新构建并测试官网，成功后自动部署。
- 其他分支推送、拉取请求和手动 CI 只执行检查。版本发布流程单独调用 CI，通过后核对资产清单、生成校验和并创建草稿。

`JobsInlineAsk-installers.zip` 包含 MacOS、WindowsOS 双击安装入口和一份共用 VSIX。请保留 `部署/` 完整目录，先安装桌面版 Visual Studio Code 1.96.0 或更高版本。

| 系统 | 解压后的入口 |
| --- | --- |
| macOS | `部署/【MacOS】双击安装（快捷入口）.command` |
| Windows | `部署/【WindowsOS】双击安装（快捷入口）.cmd` |

在系统提示时先核对来源。也可在编辑器中选择「从 VSIX 安装」，选取 `部署/公共组件/JobsInlineAsk/JobsInlineAsk.vsix`。安装器按同目录 `release.json` 检查标识、版本与摘要。实际问答需要可用的 Codex CLI、账号登录和工作区授权。

## 二、<span id="verify">从源码验收</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

CI 在 Windows Server 2025 和 macOS 15 分别运行。以下完整打包命令在 macOS 源码根目录使用 Node.js 26.15.0、npm、Python 3、PowerShell 7、zsh、ditto 和 unzip。固定版 `@vscode/vsce@4.1.1` 由 npm 获取。

```shell
node --test .github/Distribution/release.test.mjs .github/Distribution/checks.test.mjs
node .github/Distribution/build.mjs
```

在 macOS 的构建命令后加一个不存在的目录名可保留验收通过的压缩包。Windows 运行 `node .github/Distribution/build.mjs` 仅生成临时 VSIX 并回归安装器。两端均执行 10000 次本地标记解析，macOS 另执行 45 项插件测试、核对 VSIX 内容，并在最终解包目录执行 3 项 MacOS 和 13 项 PowerShell 安装测试。安装测试使用模拟编辑器和独立配置，未安装扩展、登录账号或请求模型。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
