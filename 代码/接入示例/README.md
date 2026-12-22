# JobsInlineAsk · 接入示例

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、运行与预览](#%E8%BF%90%E8%A1%8C%E4%B8%8E%E9%A2%84%E8%A7%88)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

在 MacOS 和 WindowsOS 上，桌面版 VS Code 共用这一份[行尾预览示例](./VSCode/preview.cjs)。它把示例文本交给[扩展的实际提问和排版逻辑](../项目代码/VSCode/src/question.js)，用固定中文回答演示替换结果。运行时不启动模型、不联网，也不修改编辑器里的文件。

这里演示如何在不同语言的代码行尾向 Jobs Inline Ask 提问。

## 一、<span id="运行与预览">运行与预览</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在[工程根目录](../../README.md)用 Node.js 运行。

```sh
node 代码/接入示例/VSCode/preview.cjs
```

- JavaScript 的 `// ??`、Python 的 `# len？`、SQL 的 `-- ???` 分别展示简述、符号解释、详述。字符串里的问号不会触发提问。
- 复用 `preview(languageId, lines, answer)` 时，最后一行是提问行。同步回调 `answer` 接收插件生成的提示语并返回中文正文。示例只使用固定文本，真实编辑器的工作区许可、取消与确认流程见[插件说明](../项目代码/VSCode/README.md)。
- [扩展离线测试](../../测试/VSCode/README.md) · [双端安装](../../部署/README.md)

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
