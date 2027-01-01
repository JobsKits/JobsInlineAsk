# Jobs Inline Ask 安装回归

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、离线测试](#jobs-toc-heading-2)
- [二、实机验证](#jobs-toc-heading-3)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

各测试只复制[部署目录](../../部署/README.md)中对应的系统文件夹，在没有其他平台和外部安装包的条件下校验安装、篡改拒绝和临时目录清理。以下命令从本文件所在目录执行。测试在临时目录使用替身程序，不修改日常 VS Code 扩展、CLI 或登录。

## <span id="jobs-toc-heading-2" data-jobs-toc="v2">一、离线测试 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

| 系统 | 执行方式 | 核对内容 |
| --- | --- | --- |
| MacOS | [MacOS.test.js](./MacOS.test.js) 用 Node.js 运行 | 中文路径与特殊字符、从其他目录启动、升级、重复运行、不降级、取消、未登录、回读和包损坏 |
| WindowsOS | [WindowsOS.Tests.ps1](./WindowsOS.Tests.ps1) 用 PowerShell 运行 | 13 项检查，包含命令参数、编辑器版本、安装返回码、回读、首次安装、升级、未登录和被改动的 VSIX |

```shell
node --test MacOS.test.js
```

```powershell
& '.\WindowsOS.Tests.ps1'
```

MacOS 用例在其他平台会跳过。PowerShell 的跨平台测试直接调用安装逻辑，不经过 Windows 资源管理器或 cmd.exe。平台相关的 CLI 启动路径另见[插件测试](../VSCode/README.md)。

## <span id="jobs-toc-heading-3" data-jobs-toc="v2">二、实机验证 <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a></span><!-- jobs-toc:heading-end -->

在独立配置和扩展目录中，依次核对取消、首次安装、老版本升级、同版重复执行、保留新版、登录检查和单独确认卸载。安装或升级后，核对清单中的版本、宿主实际加载的版本及标记触发效果。用 `return AdaptiveTheme(// AdaptiveTheme??` 核对行尾进度、取消、接受和撤销。实际验证范围见[盘点](../../.项目相关报告/资产盘点.md#verification)。

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
