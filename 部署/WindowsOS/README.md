# WindowsOS 安装与移除

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、安装和首次使用](#jobs-toc-heading-2)
- [二、检查与移除](#jobs-toc-heading-3)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

[【WindowsOS】双击安装（快捷入口）.cmd](../【WindowsOS】双击安装（快捷入口）.cmd) · [接入与校验](../README.md) · [共用安装包](../公共组件/JobsInlineAsk/JobsInlineAsk.vsix)

在文件资源管理器里先全部解压至本地，再双击入口，按回车安装。输入其他内容再回车可取消。需要 [**Visual Studio Code**](https://code.visualstudio.com/download) 稳定版和 Windows PowerShell 5.1。支持用户安装和系统安装，安装器会查找 x64 或 ARM64 对应的原生 `codex.exe`。可在 `jobsInlineAsk.cliPath` 中单独指定原生文件的绝对路径。

入口会保留显式执行策略。仅当执行策略全部未配置且默认受限时，才对本次子进程使用 `RemoteSigned`。下载文件仍可能被拦截，此时可使用组织批准的签名版本或从扩展面板「从 VSIX 安装」。日志在 `%TEMP%`，文件名以 `JobsInlineAsk-WindowsOS-` 开头。

仅确认安装缺失的 Codex CLI 后，默认公开 npm 源才通过 [Cloudflare](https://www.cloudflare.com/cdn-cgi/trace) 查询出口地区。仅明确为中国大陆时，才用实际包元数据比较官方源与 [npmmirror](https://developer.aliyun.com/mirror/npm)。大陆优先镜像，境外或未知只用官方源，慢速或故障时不探测大陆站点。两侧均可读取时要求版本与完整性摘要一致。显式配置和现有凭据不迁移，参数只对本次安装有效。

## <span id="jobs-toc-heading-2" data-jobs-toc="v2">一、安装和首次使用 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

```mermaid
flowchart TD
    A["双击 .cmd，回车确认"] --> B["验证本地 VSIX 和编辑器版本"]
    B --> C["安装或保留现有版本，核对结果"]
    C --> D{"CLI 可用并已登录？"}
    D -->|否| E["按提示单独确认安装或登录"]
    E --> F["再次检查"]
    D -->|是| G["在受信任项目的行尾输入提问标记"]
    F --> G
    G --> H["查看请求秒数，按 Tab 接受答案"]
```

升级后请先保存工作，结束调试再执行 `Developer: Reload Window`。在代码后输入 `// ？？` 或 `// AdaptiveTheme??`，让光标停在最后一个问号后。首次授权前请看清发送范围。已有标记可右键选「解释当前行」。按 `Esc` 取消。

## <span id="jobs-toc-heading-3" data-jobs-toc="v2">二、检查与移除 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

从本文件所在目录打开 PowerShell，运行以下命令可单独检查。需要移除时，在当前工作区先执行「重置授权」，再将 `-Check` 换成 `-Uninstall`，按提示输入大写 `YES`。仅自动安装或升级扩展使用 `-Yes`，不会代为安装 CLI 或登录。

```powershell
& '..\【WindowsOS】双击安装（快捷入口）.cmd' -Check
```

WindowsOS 安装器已通过 MacOS 上的 PowerShell 隔离测试，Windows 实机的双击、策略和登录流程待核。

[安装脚本](./Install.ps1)的 `-Check` 不写安装日志。退出码 0 表示操作成功，2 表示取消，3 表示已装扩展但 CLI 未就绪，4 表示检查时扩展未装或版本过低。卸载会保留 CLI、账号和已接受的注释。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
