# Jobs Inline Ask 测试

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、自动化覆盖](#jobs-toc-heading-2)
- [二、实机回归](#jobs-toc-heading-3)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

在当前目录用 [**Node.js**](https://nodejs.org) 运行全部测试。离线测试不会使用真实登录或修改编辑器设置。

```shell
node --test ./*.test.js
```

## <span id="jobs-toc-heading-2" data-jobs-toc="v2">一、自动化覆盖 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

| 文件 | 核对内容 |
| --- | --- |
| [core.test.js](./core.test.js) | 全角、半角和带间距的问号、名称后多个问号、注释符、字符串、敏感内容与危险输出 |
| [question.test.js](./question.test.js) | 定义与推测、跨文件边界、软链接、目标行与上下文预算 |
| [editor.test.js](./editor.test.js) | 受控编辑器替身，验证授权、请求秒数、失败重试、取消、重新授权、写入区间和条件快捷键 |
| [codex.test.js](./codex.test.js) | 测试进程模拟 CLI，核验标准输入、超时、终止、代理选择和错误分类 |
| [discovery.test.js](./discovery.test.js) | 模拟 WindowsOS 的 x64 与 ARM64 路径、npm 布局、官方扩展与原生可执行文件 |
| [i18n.test.js](./i18n.test.js) | 10 种语言的键、回退、授权和代理提示 |

## <span id="jobs-toc-heading-3" data-jobs-toc="v2">二、实机回归 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

打开一个仅有公开示例的本地文件夹。真实请求会消耗当前账户额度。使用以下两行测试，先写代码，最后单独写注释。确保语言服务已启动，按 `F12` 能从调用处跳转到声明。

```dart
String trOr(String key, String fallback) => key.isEmpty ? fallback : key;
void main() => print(trOr('ready', 'Startup failed')); //trOr？
```

- 首次取消授权，确认原文保留。再手动运行「解释当前行」，按需选择授权及网络方式。
- 这个示例只判断键是否为空。应结合本例定义回答，不能套用翻译项目里的语言判断。
- 在 `const App({super.key});//？ ？` 和 `return AdaptiveTheme(// AdaptiveTheme??` 行尾手动输入最后一个问号，光标停留 600 毫秒。确认授权后出现「请求中」并逐秒更新。已有标记可单独用右键命令测试。
- 等灰字出现，确认文件没被自动写入。按 `Tab` 后只变动注释，按 `⌘Z` 还原标记。
- 分别在请求中、预览时按 `Esc`，以及生成期间移动光标或切换文件，确认无迟到写入。再试独立行、`// ？？`、`// ???` 和 `// why`。
- 暂停自动解释后验证保留手动入口，恢复后确认可自动触发。执行「重置授权」后，下一次重新询问。
- 浅色、深色和跟随系统主题下分别检查灰字、悬停全文和状态栏。真实验收范围以[记录](../../.项目相关报告/资产盘点.md#verification)为准。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
