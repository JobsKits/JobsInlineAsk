# Jobs Inline Ask 官网

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、从源码构建](#build)
- [二、GitHub Pages 自动发布](#pages)
- [三、交付与验证](#delivery)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：24（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[访问官网](https://jobskits.github.io/JobsInlineAsk/)或[打开本地预览](./index.html)即可在浏览器中试用行尾问答。演示无需登录，既不读取本机文件，也不调用模型。真实扩展的工作区授权和发送范围见[项目说明](../README.md#privacy)。

- 顶栏始终置顶，组名滚到顶栏下沿后保持可见，随本组末尾移出。右下角箭头立即跳到页首或页尾。页首只显示向下，页尾只显示向上，页中双向可用，整页可见时隐藏两键。
- 点按三维键盘的 `??` 问整行，`//` 试问示例中的 `trim`，`???` 查看详细解释。真实扩展按名称提问时使用 `// trim?`。
- 拖动键盘或按方向键旋转，按 Home 复位。示例代码获得焦点时，空格提问，出现预览后按 Tab 接受或 Esc 取消。也可直接点按编辑器按钮。
- [安装指南](./index.html#install)提供 [MacOS 和 Windows 双端安装包](./JobsInlineAsk-installers.zip)。页面展示 ZIP 摘要，每个系统的安装器都内嵌 VSIX 和清单，构建时逐端与手动安装包核对。
- [数据库与版本](./index.html#databases)说明工作区授权、内存预览、文件保存和登录凭据的归属。[工作原理](./index.html#diagrams)可切换三张图，支持滚轮、双指捏合、中键上下拖动、方向键、加减键和 Home 复位。

## 一、<span id="build">从源码构建</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

在项目根目录执行。构建和测试使用本机 Chrome、unzip 和 [**Node.js**](https://nodejs.org/)，本机验证版本为 26.15.0。依赖见[锁文件](./Src/package-lock.json)。

```shell
cd .官网/Src
npm ci --ignore-scripts
npm run build
npm test
```

- [构建脚本](./Src/build.mjs)读取[扩展元数据](../项目代码/VSCode/package.json)，核对压缩包内的标识、版本和 VSIX 摘要，用[实际解析与排版逻辑](../项目代码/VSCode/src/question.js)处理固定回答。重新发布扩展时，先按[打包流程](../.github/Distribution/README.md#verify)生成并替换官网里的 ZIP，再重建网页。
- 文字和示例见[页面模板](./Src/Page.html)，样式见[样式表](./Style.css)。[三维键盘](./Src/Keyboard.js)由 [**Three.js**](https://threejs.org/) 0.180.0 在本地生成模型和键帽纹理，许可随 [App.js](./App.js) 保留。图形不可用时可操作静态键盘。
- [页面交互](./Src/App.js)和[图表交互](./Src/Diagrams.js)随脚本打包。构建时从[双端安装流程](../README.md#start)和[问答流程](../README.md)提取三张 [**Mermaid**](https://mermaid.js.org/) 图，在页面内纵向排列。修改图源后重新构建，浏览器端无需加载图表库。

## 二、<span id="pages">GitHub Pages 自动发布</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- **首次启用**　在 `JobsKits/JobsInlineAsk` 的 [Settings → Pages](https://github.com/JobsKits/JobsInlineAsk/settings/pages) 中，将「Build and deployment → Source」设为 [**GitHub Actions**](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。默认分支使用 `main`。
- **自动发布**　每次推送 `main`，[Pages](../.github/workflows/Pages.yml) 调用[现有 CI](../.github/workflows/CI.yml) 验收扩展和双端安装器。构建脚本用本次 ZIP 生成下载摘要和网页，浏览器回归通过后只上传下方四个交付文件。部署任务使用 `github-pages` 环境。其他分支、拉取请求和版本标签不更新官网。
- **手动重发**　若首次推送时还未启用 Pages，设置完成后打开 [Actions → Pages](https://github.com/JobsKits/JobsInlineAsk/actions/workflows/Pages.yml)，选择「Run workflow」和 `main`。在对应提交的部署记录中打开[官网](https://jobskits.github.io/JobsInlineAsk/)，核对演示、版本与下载摘要。

## 三、<span id="delivery">交付与验证</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

- 仅将 `index.html`、`Style.css`、`App.js`、`JobsInlineAsk-installers.zip` 放在同一目录即可独立使用。静态托管时保持相对位置，更新或撤下时按这四份文件一起处理。
- [浏览器回归](./Src/verify.mjs)使用 Playwright Core 1.56.1 和本机 Chrome，覆盖文件直开、三维交互、静态回退、安装切换、下载摘要、流程图和长页面定位。实测范围及尚未验证的项目见[资产盘点](../.项目相关报告/资产盘点.md#website)。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
