# Jobs Inline Ask

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、接入](#jobs-toc-heading-2)
- [二、插件结构](#jobs-toc-heading-3)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

在代码行尾输入 `//trOr？` 或 `// AdaptiveTheme??` 问一个名字，输入 `// ??` 问整行。问号旁会出现「请求中」和已等待的秒数。灰字答案出现后按 `Tab` 写入，按 `Esc` 取消。鼠标停在问号或状态栏上可看全文。

```dart
Text(trOr(TrKeys.initializationFailed, 'Startup failed')), //trOr？
```

## <span id="jobs-toc-heading-2" data-jobs-toc="v2">一、接入 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

完整解压安装包，双击对应系统的「双击安装（快捷入口）」，按回车安装并检查 [**Codex**](https://openai.com/codex) 登录。在 [**Visual Studio Code**](https://code.visualstudio.com) 打开受信任的本地项目，确认编辑器选择了正确语言。首次选择「仅这一次」或「允许此工作区」。如检测到系统本机代理，可选择沿用或保留进程原有环境。

扩展发送当前代码、默认前两行和按名称提问时能定位到的项目内定义片段，使用登录账号额度。请勿处理保密代码。用命令面板搜索 `Jobs Inline Ask`，可以手动解释、检查登录、暂停自动触发或重置授权。自动触发关闭时，保留标记并执行「解释当前行」。

## <span id="jobs-toc-heading-3" data-jobs-toc="v2">二、插件结构 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

| 位置 | 责任 |
| --- | --- |
| `package.json` 与 `package.nls*.json` | 注册命令、快捷键、设置和本地化 |
| `src/extension.js` | 编辑事件、授权、预览、版本检查与局部替换 |
| `src/core.js` 和 `src/question.js` | 解析标记、限制上下文、生成提问与过滤输出 |
| `src/definition.js` | 通过语言服务定位同一工作区内的唯一定义 |
| `src/codex.js` 和 `src/network.js` | 子进程、超时、登录检查与可选的本机代理 |
| `src/i18n.js` | 运行时提示与语言回退 |

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
