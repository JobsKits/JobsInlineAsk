# 行尾问答需求与验收

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、原始需求](#jobs-toc-heading-2)
- [二、验收范围](#jobs-toc-heading-3)
- [三、官网交互与验收](#website)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

从代码编辑器内发问，就地预览一句可以保留下来的中文解释。

## <span id="jobs-toc-heading-2" data-jobs-toc="v2">一、原始需求 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

> 目前，我的VScode里面接入了ChatGPT，我比如有一行我不懂，我希望我直接在代码里以注释的形式问这句话的意思，比如// ？？ 就能给出回复，填充我输入的？？ 可以吗？我记得以前有个AI可以这么干，我只是没玩过，我只是听说

> 可以啊。你帮我做，如何接入你也告诉我，并写好README.md

> 比如：Text(trOr(TrKeys.initializationFailed, 'Startup failed')),
> 我不懂什么叫trOr
> 我输入//trOr？ 也要能注释告诉我trOr是什么

> 这里面的README.md里面说了命令行/终端安装，不如你封装一个脚本来的快（需要支持WindowsOS/MacOS）

> 这个也不行啊。我觉得是否应该在这个上面加一个比如“请求中”来帮忙

## <span id="jobs-toc-heading-3" data-jobs-toc="v2">二、验收范围 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

| 使用目的 | 可验证结果 |
| --- | --- |
| 解释整行 | `// ??` 与 `// ？？` 等价，原代码中的空合并运算符不被替换 |
| 解释指定符号 | `//trOr？` 优先使用同工作区唯一定义，缺少定义时标明推测 |
| 截图中的写法 | `const App({super.key});//？ ？` 问整行，`return AdaptiveTheme(// AdaptiveTheme??` 只问名称 |
| 进度 | 问号旁显示请求秒数和取消方式，回答或失败时结束计时，不把进度写进代码 |
| 双击安装 | MacOS 和 WindowsOS 分别提供快捷入口，各自内嵌同一版本的扩展和校验清单，单独复制后即可使用，可以检查当前版本与 CLI 登录 |
| 确认写入 | 接受前只显示预览，接受后仅替换提问标记并保留注释符，可撤销 |
| 保护工作现场 | 文档变化、切换编辑器、移动光标或取消后，不用旧回答改动文件 |
| 本机使用 | 交付可安装 VSIX、可编辑源码、中文接入文档和离线测试 |
| [项目官网](../.官网/index.html) | 用 [**Three.js**](https://threejs.org/) 展示可操作的提问、接受与取消，提供 MacOS 和 Windows 安装包 |

平台选择为桌面版 [**Visual Studio Code**](https://code.visualstudio.com) 原生扩展，使用用户本机 [**Codex**](https://openai.com/codex) CLI。自动触发延时、授权范围、上下文上限和代理选择是本版实现决策。实测与待核项见[资产盘点](../.项目相关报告/资产盘点.md)。

## 三、<span id="website">官网交互与验收</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- 官网面向首次使用扩展的开发者。采用可按压的三维键帽与示例编辑器，先试问，再按系统查看安装步骤。手机与桌面共用页面，窄屏依次显示介绍、键盘和示例。
- 演示只处理固定样例，不读取工作区、不提交模型请求。预览前取消、切换问法、接受后重试均需保持原代码。图形上下文丢失或浏览器不支持三维绘制时仍可操作。
- [数据库与版本](../.官网/index.html#databases)区分页面内存、编辑器设置、源文件和 CLI 登录。检查[双端安装流程与问答流程](../.官网/index.html#diagrams)、安装包版本和摘要，结果见[官网验收](../.项目相关报告/资产盘点.md#website)。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
