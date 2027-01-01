# JobsInlineAsk · 接入指南

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、MacOS 桌面端](#platform-1)
- [二、WindowsOS 桌面端](#platform-2)
- [三、VS Code 扩展宿主](#platform-3)
- [四、本地离线测试](#platform-4)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：29（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[网页版](./index.html) · [接口参考](./api.html) · [项目首页](../README.md) · [测试说明](../.测试/VSCode/README.md)

桌面 VS Code 1.96 及以上版本使用本机已登录的 Codex CLI。只在可信工作区启用，先用不含敏感信息的示例试用。扩展未开放独立 HTTP 服务，接口页列出七条宿主命令。

## 一、<span id="platform-1">MacOS 桌面端</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

从[安装说明](../部署/README.md)选择 MacOS。安装后重新加载编辑器。按 ⇧⌘P 运行「Jobs Inline Ask · 检查 Codex 连接」。若未识别 CLI，先在当前用户终端确认可执行文件和登录状态，再重启编辑器。

<details><summary>查看MacOS 桌面端示例</summary>

```sh
command -v codex
codex login status
```

</details>

## 二、<span id="platform-2">WindowsOS 桌面端</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

从[安装说明](../部署/README.md)选择 WindowsOS。安装后重新加载编辑器。按 Ctrl+Shift+P 运行「Jobs Inline Ask · 检查 Codex 连接」。若未识别 CLI，先在当前用户终端确认可执行文件和登录状态，再重启编辑器。

<details><summary>查看WindowsOS 桌面端示例</summary>

```powershell
Get-Command codex
codex login status
```

</details>

## 三、<span id="platform-3">VS Code 扩展宿主</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在可信工程选中一段公开代码或把光标放在目标行，再调用 ask。检查预览后才接受，取消时不写入文本。故障排查可在[插件工程](../项目代码/VSCode/)按 F5 启动调试宿主。

<details><summary>查看VS Code 扩展宿主示例</summary>

```js
const vscode = require('vscode')
await vscode.commands.executeCommand('jobsInlineAsk.check')
// 手动请求前确认当前文档可安全发送。
await vscode.commands.executeCommand('jobsInlineAsk.ask')
```

</details>

## 四、<span id="platform-4">本地离线测试</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

进入项目根执行以下命令。内置测试用模拟返回验证预览替换和权限边界，不要求真实请求。

<details><summary>查看本地离线测试示例</summary>

```sh
cd 项目代码/VSCode
npm test
```

</details>

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
