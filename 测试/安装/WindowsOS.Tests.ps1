#Requires -Version 5.1
<#
离线安装回归：在临时目录用假的 code.cmd 和独立用户配置验证安装器。
不读真实账号，不安装任何扩展或软件。测试退出时清理本次创建的临时目录。
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2
$windowsHost = [IO.Path]::DirectorySeparatorChar -eq '\'
$engine = (Get-Process -Id $PID).Path
$deploy = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) '部署'
$temp = Join-Path ([IO.Path]::GetTempPath()) ('JobsInlineAsk-' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $temp '迁移 验证 & (QA)!'
$bin = Join-Path $temp 'bin'
$installer = Join-Path $stage 'WindowsOS\Install.ps1'
$releaseDir = Join-Path $stage '公共组件\JobsInlineAsk'
$state = Join-Path $temp 'version.txt'
$calls = Join-Path $temp 'install.txt'
$script:Cases = 0

function Test-Run {
    param([string]$Label, [string]$Arguments, [int]$Expected, [hashtable]$Options = @{})
    $spec = [Diagnostics.ProcessStartInfo]::new()
    $spec.FileName = $engine
    $spec.Arguments = "-NoLogo -NoProfile -NonInteractive -File `"$installer`" $Arguments"
    $spec.UseShellExecute = $false
    $spec.WorkingDirectory = $temp
    $spec.RedirectStandardInput = $true
    $spec.RedirectStandardError = $true
    $spec.RedirectStandardOutput = $true
    $vars = $spec.EnvironmentVariables
    # 不让宿主或安装器回落到本机代码、真实账号或系统安装路径。
    foreach ($key in @('HOME','USERPROFILE','APPDATA','LOCALAPPDATA','ProgramW6432','ProgramFiles',
        'ProgramFiles(x86)','TEMP','TMP','TMPDIR','npm_config_prefix','NPM_CONFIG_PREFIX','CODEX_HOME',
        'XDG_CACHE_HOME','XDG_CONFIG_HOME','XDG_DATA_HOME')) { $vars[$key] = $temp }
    $vars['PATH'] = $bin
    $vars['FAKE_STATE'] = $state
    $vars['FAKE_INSTALLS'] = $calls
    $vars['FAKE_VERSION'] = $version
    $vars['FAKE_EDITOR'] = '1.150.0'
    $vars['FAKE_RESULT'] = '0'
    $vars['FAKE_SKIP'] = '0'
    $vars['FAKE_LOGIN'] = '0'
    $vars['POWERSHELL_TELEMETRY_OPTOUT'] = '1'
    $vars['POWERSHELL_UPDATECHECK'] = 'Off'
    foreach ($k in $Options.Keys) { $vars[$k] = $Options[$k] }
    $process = [Diagnostics.Process]::Start($spec)
    try {
        $process.StandardInput.Close()
        $out = $process.StandardOutput.ReadToEndAsync()
        $err = $process.StandardError.ReadToEndAsync()
        if (!$process.WaitForExit(30000)) { $process.Kill(); throw "$Label 超时" }
        if ($process.ExitCode -ne $Expected) {
            throw "$Label 预期 $Expected，得到 $($process.ExitCode)。$($out.Result) $($err.Result)"
        }
        if ($out.Result.Contains('SIMULATED_SECRET')) { throw '登录文本被输出' }
    } finally { $process.Dispose() }
    $script:Cases++
    Write-Host "通过  $Label"
}

function New-FakeEditor {
    $file = Join-Path $bin 'code.cmd'
    if ($windowsHost) {
        $text = @'
@echo off
setlocal DisableDelayedExpansion
if "%~1"=="--version" goto version
if "%~1"=="--list-extensions" goto query
if not "%~1"=="--install-extension" exit /b 42
if not exist "%~2" exit /b 43
echo install>>"%FAKE_INSTALLS%"
if not "%FAKE_RESULT%"=="0" exit /b %FAKE_RESULT%
if "%FAKE_SKIP%"=="0" >"%FAKE_STATE%" echo jobskits.jobs-inline-ask@%FAKE_VERSION%
exit /b 0
:version
echo %FAKE_EDITOR%
exit /b 0
:query
if exist "%FAKE_STATE%" type "%FAKE_STATE%"
exit /b 0
'@
        [IO.File]::WriteAllText($file, $text.Replace("`r`n","`n").Replace("`n","`r`n"), [Text.Encoding]::ASCII)
    } else {
        $text = @'
#!/bin/sh
case "$1" in
--version) echo "$FAKE_EDITOR";;
--list-extensions) if [ -f "$FAKE_STATE" ]; then /bin/cat "$FAKE_STATE"; fi;;
--install-extension)
  [ -f JobsInlineAsk.vsix ] || exit 43
  echo install >> "$FAKE_INSTALLS"
  [ "$FAKE_RESULT" = 0 ] || exit "$FAKE_RESULT"
  if [ "$FAKE_SKIP" = 0 ]; then echo "jobskits.jobs-inline-ask@$FAKE_VERSION" > "$FAKE_STATE"; fi;;
*) exit 42;;
esac
exit 0
'@
        [IO.File]::WriteAllText($file, $text.Replace("`r`n","`n"), [Text.Encoding]::ASCII)
        & /bin/chmod u+x $file
        $mock = Join-Path $bin 'codex.exe'
        $text = @'
#!/bin/sh
case "$1" in
--version) echo codex-cli;;
exec) echo --ignore-user-config --ephemeral;;
login) [ "$2" = status ] || exit 49; echo SIMULATED_SECRET; exit "$FAKE_LOGIN";;
*) exit 44;;
esac
'@
        [IO.File]::WriteAllText($mock, $text.Replace("`r`n","`n"), [Text.Encoding]::ASCII)
        & /bin/chmod u+x $mock
    }
}

function Start-Tests {
    Write-Host 'WindowsOS 安装器离线回归，只使用临时目录及测试替身，不会修改用户扩展。'
    $packageSource = Join-Path $deploy '公共组件\JobsInlineAsk'
    $version = (Get-Content -LiteralPath (Join-Path $packageSource 'release.json') -Encoding UTF8 -Raw | ConvertFrom-Json).version
    $package = Join-Path $releaseDir 'JobsInlineAsk.vsix'
    foreach ($folder in @($bin,$releaseDir,(Split-Path -Parent $installer))) { [void][IO.Directory]::CreateDirectory($folder) }
    Copy-Item -LiteralPath (Join-Path $deploy 'WindowsOS\Install.ps1') -Destination $installer
    foreach ($name in @('release.json','JobsInlineAsk.vsix')) {
        Copy-Item -LiteralPath (Join-Path $packageSource $name) -Destination $releaseDir
    }
    New-FakeEditor
    # Windows 下不伪造原生 EXE，预期扩展成功后报告 CLI 缺失。Unix 测试宿主额外模拟 CLI。
    $ready = if ($windowsHost) { 3 } else { 0 }
    Test-Run '帮助' '-Help' 0
    Test-Run '无终端不自动确认' '' 2
    Test-Run '卸载拒绝免确认' '-Yes -Uninstall' 64
    Test-Run '未安装时只读' '-Check' 4
    Test-Run '低版本编辑器' '-Yes' 1 @{ FAKE_EDITOR = '1.95.9' }
    if (Test-Path -LiteralPath $calls) { throw '出现意外安装' }
    Test-Run '保留安装失败码' '-Yes' 19 @{ FAKE_RESULT = '19' }
    Test-Run '未回读到目标版本' '-Yes' 1 @{ FAKE_SKIP = '1' }
    Test-Run '首次安装' '-Yes' $ready
    $count = [IO.File]::ReadAllLines($calls).Length
    Test-Run '同版本重复执行' '-Yes' $ready
    Test-Run 'CLI 尚未登录或不存在' '-Check' 3 @{ FAKE_LOGIN = '1' }
    [IO.File]::WriteAllText($state, "JobsKits.jobs-inline-ask@9999.0.0`n", [Text.Encoding]::ASCII)
    Test-Run '不降级' '-Yes' $ready
    if ([IO.File]::ReadAllLines($calls).Length -ne $count) { throw '不应重复安装或降级' }
    [IO.File]::WriteAllText($state, "JobsKits.jobs-inline-ask@0.0.1`n", [Text.Encoding]::ASCII)
    Test-Run '旧版升级' '-Yes' $ready
    if ([IO.File]::ReadAllLines($calls).Length -ne $count + 1) { throw '未执行升级' }
    [IO.File]::AppendAllText($package, 'invalid')
    Test-Run '拒绝损坏的 VSIX' '-Yes' 1
    Write-Host "已通过 $script:Cases 项离线测试。"
}

try { Start-Tests } finally {
    if ([IO.Directory]::Exists($temp)) { [IO.Directory]::Delete($temp, $true) }
}
