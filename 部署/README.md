# Jobs Inline Ask · 双击安装

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、安装结果怎么看](#jobs-toc-heading-2)
- [二、安装文件和校验](#jobs-toc-heading-3)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

完整解压后，保留 `MacOS`、`WindowsOS` 和 `公共组件`。装好 [**Visual Studio Code**](https://code.visualstudio.com/download) 稳定版 1.96.0 或更高版本，双击对应入口，回车确认。

## <span id="jobs-toc-heading-2" data-jobs-toc="v2">一、安装结果怎么看 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

| 平台 | 双击此文件 | 详细说明 |
| --- | --- | --- |
| MacOS | [【MacOS】双击安装（快捷入口）.command](./【MacOS】双击安装（快捷入口）.command) | [检查和移除](./MacOS/README.md) |
| WindowsOS | [【WindowsOS】双击安装（快捷入口）.cmd](./【WindowsOS】双击安装（快捷入口）.cmd) | [检查、执行策略和移除](./WindowsOS/README.md) |

- 已有同版或更新版本会保留，低版本升级后复查。CLI 未安装时，如有 npm 可另按回车同意全局安装。未登录时可另按回车进入官方登录。无需向脚本提供密码或密钥。
- 提示「扩展已就绪，Codex 尚未就绪」时，请按 [CLI 官方说明](https://developers.openai.com/codex/cli/)处理缺项，再双击检查。检查登录不会发送模型请求。
- 若升级前窗口已经打开，请先保存工作，结束调试后执行 `Developer: Reload Window`。在代码行尾输入 `// ？？` 或 `// AdaptiveTheme??`。请求中会显示秒数，出现答案后按 `Tab` 接受，`Esc` 取消。已有标记可右键选「解释当前行」。
- 首次授权会说明发送范围。默认发送目标代码与前两行，名称提问可能附带工作区定义片段。会消耗账号额度，不要提交机密代码。

## <span id="jobs-toc-heading-3" data-jobs-toc="v2">二、安装文件和校验 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

两端共用 [JobsInlineAsk.vsix](./公共组件/JobsInlineAsk/JobsInlineAsk.vsix)。核对这份 VSIX 的版本与 SHA-256 时，请以同一安装包中 [release.json](./公共组件/JobsInlineAsk/release.json) 的 `version` 和 `sha256` 为准。官网显示的是整个 ZIP 的 SHA-256。校验不通过请重新取得完整可信副本，不要手工修改清单。安装脚本不会自动安装编辑器、改代理或卸载共享依赖。

脚本无法启动时，扩展面板右上角选「…」→「从 VSIX 安装」，选择上面的 VSIX。WindowsOS 的原生双击与首次登录仍待实机验证。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
