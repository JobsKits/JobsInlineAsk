# MacOS 安装与移除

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

[【MacOS】双击安装（快捷入口）.command](../【MacOS】双击安装（快捷入口）.command) · [接入与校验](../README.md) · [共用安装包](../公共组件/JobsInlineAsk/JobsInlineAsk.vsix)

在访达中双击入口，按回车安装。输入其他内容再回车可取消。脚本会使用 [**Visual Studio Code**](https://code.visualstudio.com/download) 稳定版，支持安装在「应用程序」目录的版本，无需手工添加 `code` 命令。

如系统禁止打开脚本，请从可信来源重新取得完整安装包，或在编辑器扩展面板选择「从 VSIX 安装」。系统临时目录中以 `JobsInlineAsk-` 开头的文件记录安装步骤，确切位置见启动提示。

## <span id="jobs-toc-heading-2" data-jobs-toc="v2">一、安装和首次使用 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

```mermaid
flowchart TD
    A["双击 .command，回车确认"] --> B["验证本地 VSIX 和编辑器版本"]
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

从本文件所在目录运行以下命令可单独检查。需要移除时，在当前工作区先执行「重置授权」，再将 `--check` 换成 `--uninstall`，按提示输入大写 `YES`。仅自动安装或升级扩展使用 `--yes`，不会代为安装 CLI 或登录。

```shell
"../【MacOS】双击安装（快捷入口）.command" --check
```

[安装脚本](./Install.command)的 `--check` 不写安装日志。退出码 0 表示操作成功，2 表示取消，3 表示已装扩展但 CLI 未就绪，4 表示检查时扩展未装或版本过低。卸载会保留 CLI、账号和已接受的注释。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
