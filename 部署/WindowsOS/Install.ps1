#Requires -Version 5.1
<#
Jobs Inline Ask · WindowsOS 安装程序
仅在用户确认后安装本地 VSIX。已有同版或新版时保留。Codex 的安装与登录单独确认。
-Check 只检查，-Yes 仅免除扩展安装确认，-Uninstall 需要输入 YES。日志不包含凭据。
#>
[CmdletBinding()]
param(
    [Alias('-Check')][switch]$Check,
    [Alias('-Yes')][switch]$Yes,
    [Alias('-Uninstall')][switch]$Uninstall,
    [Alias('-Help')][switch]$Help
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2
$script:ExtensionId = 'JobsKits.jobs-inline-ask'
$script:LogPath = $null
$script:FailureCode = 1

# 仅交互控制台着色，保留重定向、纯文本和 Sourcetree 的原始输出。
function Test-JobsInstallColor {
    if ($Host.Name -ne 'ConsoleHost' -or [Console]::IsInputRedirected -or [Console]::IsOutputRedirected -or
        (Test-Path Env:NO_COLOR) -or $env:PLAIN_OUTPUT -eq '1' -or $env:TERM -eq 'dumb' -or
        ($env:OS -ne 'Windows_NT' -and !$env:TERM) -or $env:IS_SOURCETREE_RUNTIME -eq '1') { return $false }
    return -not ([Environment]::GetEnvironmentVariables().Keys -match '^SOURCE_?TREE')
}
# 同步原始日志与终端提示，提问后复位再读取。
function Write-Step {
    param([string]$Text, [string]$Color = '', [switch]$Question, [switch]$NoNewline)
    if ($Color -and (Test-JobsInstallColor)) {
        if ($Question -and $Host.UI.PSObject.Properties['SupportsVirtualTerminal'] -and $Host.UI.SupportsVirtualTerminal) {
            [Console]::Write([string][char]27 + '[1;31m' + $Text + [char]27 + '[0m')
            if (!$NoNewline) { [Console]::WriteLine() }
        } else {
            Write-Host $Text -ForegroundColor $Color -NoNewline:$NoNewline
        }
    } else {
        Write-Host $Text -NoNewline:$NoNewline
    }
    if ($script:LogPath) {
        [IO.File]::AppendAllText($script:LogPath, "$Text`r`n", [Text.Encoding]::UTF8)
    }
}

function Confirm-Action {
    param([string]$Message, [string]$Expected = '')
    if ([Console]::IsInputRedirected -or [Console]::IsOutputRedirected) {
        Write-Step '当前没有交互终端，已取消。自动化请使用 -Yes 或 -Check。' Yellow
        return $false
    }
    Write-Step $Message Red -Question
    $reply = [Console]::ReadLine()
    return ($null -ne $reply -and $reply -ceq $Expected)
}

function Assert-LocalItem {
    param([string]$Path, [bool]$Directory)
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
    if ($item.PSIsContainer -ne $Directory -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "路径类型错误或包含重解析点，已停止：$Path"
    }
}

function Get-VerifiedRelease {
    $deploy = Split-Path -Parent $PSScriptRoot
    $common = Join-Path $deploy '公共组件'
    $dir = Join-Path $common 'JobsInlineAsk'
    $package = Join-Path $dir 'JobsInlineAsk.vsix'
    $manifest = Join-Path $dir 'release.json'
    foreach ($folder in @($deploy, $common, $dir)) { Assert-LocalItem $folder $true }
    foreach ($file in @($manifest, $package)) { Assert-LocalItem $file $false }
    $release = Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($release.id -cne $script:ExtensionId -or $release.version -notmatch '^\d+\.\d+\.\d+$' -or
        $release.sha256 -cnotmatch '^[0-9a-f]{64}$') {
        throw "发行清单无效：$manifest"
    }
    if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne $release.sha256) {
        throw "VSIX 的 SHA-256 不匹配。请重新获取完整安装包。"
    }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead($package)
    try {
        $entries = @($archive.Entries | Where-Object { $_.FullName -eq 'extension/package.json' })
        if ($entries.Count -ne 1 -or $entries[0].Length -gt 1048576) { throw 'VSIX 内的扩展清单异常。' }
        $reader = [IO.StreamReader]::new($entries[0].Open(), [Text.Encoding]::UTF8)
        try { $meta = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
        if ("$($meta.publisher).$($meta.name)" -cne $script:ExtensionId -or $meta.version -cne $release.version) {
            throw 'VSIX 内的扩展标识或版本与发行清单不符。'
        }
    } finally { $archive.Dispose() }
    return [pscustomobject]@{ File = $package; Version = [version]$release.version }
}

function Find-Application {
    param([string]$Name)
    $command = Get-Command -Name $Name -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if ($command) { return $command.Source }
}

function Find-Editor {
    $candidates = @((Find-Application 'code.cmd'))
    foreach ($base in @($env:LOCALAPPDATA, $env:ProgramW6432, $env:ProgramFiles, ${env:ProgramFiles(x86)})) {
        if (!$base) { continue }
        foreach ($path in @('Programs\Microsoft VS Code\bin\code.cmd', 'Microsoft VS Code\bin\code.cmd')) {
            $candidate = Join-Path $base $path
            if (Test-Path -LiteralPath $candidate -PathType Leaf) { $candidates += $candidate }
        }
    }
    foreach ($editor in ($candidates | Select-Object -Unique)) {
        if (!$editor) { continue }
        $info = Invoke-Probe $editor @('--version')
        if ($info.Code -eq 0 -and $info.Text -match '(?m)^(\d+\.\d+\.\d+)\s*$' -and
            [version]$Matches[1] -ge [version]'1.96.0') {
            Write-Step "安装目标  当前用户的 VS Code $($Matches[1]) · $editor"
            return $editor
        }
        Write-Step "VS Code 不可用或版本过旧，继续检查其他位置。$editor" Yellow
    }
    throw '未找到 VS Code 稳定版 1.96.0 或更高版本。请安装后重试 https://code.visualstudio.com/download'
}

# 只解析标准输出和退出码，避免将登录状态原文和外部工具的完整环境写到日志。
function Invoke-Probe {
    param([string]$File, [string[]]$Arguments)
    $ErrorActionPreference = 'Continue'
    $global:LASTEXITCODE = $null
    $lines = @(& $File @Arguments 2>$null)
    $result = $LASTEXITCODE
    if ($null -eq $result) { throw "无法启动 $File" }
    return [pscustomobject]@{ Code = $result; Text = ($lines -join "`n") }
}

function Assert-Success {
    param([int]$Code, [string]$Task)
    if ($Code -ne 0) {
        $script:FailureCode = $Code
        throw "$Task 失败，退出码 $Code。"
    }
}

function Get-InstalledVersion {
    param([string]$Editor)
    $query = Invoke-Probe $Editor @('--list-extensions', '--show-versions')
    Assert-Success $query.Code '读取扩展列表'
    foreach ($line in ($query.Text -split "`n")) {
        if ($line.Trim() -match '^JobsKits\.jobs-inline-ask@(.+)$') {
            $version = $Matches[1]
            if ($version -notmatch '^\d+\.\d+\.\d+$') { throw '无法判断已安装版本，已保留原扩展。' }
            return [version]$version
        }
    }
}

function Find-Codex {
    $cpu = 'x64'
    $arch = 'x86_64'
    if (@($env:PROCESSOR_ARCHITEW6432, $env:PROCESSOR_ARCHITECTURE) -contains 'ARM64') {
        $cpu = 'arm64'
        $arch = 'aarch64'
    }
    $prefixes = @($env:PATH.Split([IO.Path]::PathSeparator))
    if ($env:npm_config_prefix) { $prefixes += $env:npm_config_prefix }
    if ($env:USERPROFILE) { $prefixes += (Join-Path $env:USERPROFILE '.local\bin') }
    if ($env:APPDATA) { $prefixes += (Join-Path $env:APPDATA 'npm') }
    if ($env:LOCALAPPDATA) { $prefixes += (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links') }
    if ($env:ProgramFiles) { $prefixes += (Join-Path $env:ProgramFiles 'nodejs') }
    foreach ($entry in $prefixes) {
        $base = $entry.Trim('"')
        if (!$base -or ![IO.Path]::IsPathRooted($base)) { continue }
        $native = Join-Path $base 'codex.exe'
        if (Test-Path -LiteralPath $native -PathType Leaf) { return $native }
        $scope = Join-Path $base 'node_modules\@openai'
        if (!(Test-Path -LiteralPath $scope -PathType Container)) { continue }
        foreach ($pkg in @("codex\node_modules\@openai\codex-win32-$cpu", "codex-win32-$cpu", 'codex')) {
            foreach ($bin in @('bin', 'codex')) {
                $candidate = Join-Path $scope "$pkg\vendor\$arch-pc-windows-msvc\$bin\codex.exe"
                if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
            }
        }
    }
    if ($env:USERPROFILE) {
        $folder = Join-Path $env:USERPROFILE '.vscode\extensions'
        $extensions = Get-ChildItem -LiteralPath $folder -Directory -Filter 'openai.chatgpt-*' -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime -Descending
        foreach ($ext in $extensions) {
            if ($ext.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
            $candidate = Join-Path $ext.FullName "bin\windows-$arch\codex.exe"
            if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
        }
    }
}

# 仅保留出口地区，不输出公网 IP。沿用当前进程已有代理。
function Get-JobsPublicRegion([string]$Curl) {
    if ($env:JOBS_DOWNLOAD_REGION) {
        $requested = $env:JOBS_DOWNLOAD_REGION.ToUpperInvariant()
        if ($requested -in @('CN','OVERSEAS')) { return $requested }
        return 'unknown'
    }
    if (!$Curl) { return 'unknown' }
    try {
        $lines = @(& $Curl -q -sf --proto '=https' --connect-timeout 2 --max-time 3 --max-filesize 4096 'https://www.cloudflare.com/cdn-cgi/trace' 2>$null | Where-Object { $_ -clike 'loc=*' })
        if ($LASTEXITCODE -eq 0 -and $lines.Count -eq 1 -and $lines[0] -cmatch '^loc=([A-Z]{2})$' -and $Matches[1] -cne 'XX') { return $Matches[1] }
    } catch [Management.Automation.PipelineStoppedException] { throw }
      catch [OperationCanceledException] { throw }
      catch {}
    return 'unknown'
}

# 仅明确大陆可自动使用大陆镜像。镜像持续低速时按实际传输速率选路。
function Get-JobsPublicOrder([string]$Region, [string]$Official, [string]$Mirror, [long]$DirectRate, [long]$MirrorRate) {
    if ($Region -cne 'CN' -or $MirrorRate -le 0) { return $Official }
    if ($MirrorRate -ge 131072 -or $MirrorRate -gt $DirectRate) { return $Mirror, $Official }
    return $Official, $Mirror
}

# 用户或安装目录有显式设置时完全沿用 npm 行为，避免将私有包、凭据或代理配置带到镜像。
function Test-JobsNpmDefault([string]$Node, [string]$Cli) {
    if ([Environment]::GetEnvironmentVariables().Keys -match '^(?:npm_config_|npm_token$|node_auth_token$)') { return $false }
    $user = [Environment]::GetFolderPath('UserProfile')
    $prefix = Split-Path -Parent $Node
    $paths = @((Join-Path $user '.npmrc'),(Join-Path $prefix 'etc/npmrc'),(Join-Path $prefix '.npmrc'))
    if ($env:APPDATA) { $paths += Join-Path $env:APPDATA 'npm/etc/npmrc' }
    foreach ($path in $paths) { if (Test-Path -LiteralPath $path) { return $false } }
    $builtin = Join-Path (Split-Path -Parent (Split-Path -Parent $Cli)) 'npmrc'
    if ((Test-Path -LiteralPath $builtin) -and (Select-String -LiteralPath $builtin -Pattern 'registry|proxy|auth|token|userconfig|globalconfig' -Quiet)) { return $false }
    return $true
}

# 探测固定白名单中该包的真实元数据，限时限量，不使用或展示 npm 凭据。
function Read-JobsNpmSample([string]$Curl, [string]$Source, [string]$Name, [string]$Version) {
    if ($Name -cnotin @('@openai/codex','pnpm','yarn','npm','@yarnpkg/cli-dist') -or $Version -cnotmatch '^(?:latest|[0-9]+\.[0-9]+\.[0-9]+)$') { return }
    $url = $Source + '/' + $Name.Replace('/', '%2f') + '/' + $Version
    $file = [IO.Path]::GetTempFileName()
    try {
        $received = & $Curl -q -sf --proto '=https' --max-time 4 --connect-timeout 2 --max-filesize 524288 -o $file -w '%{http_code} %{speed_download}' $url 2>$null
        if ($LASTEXITCODE -ne 0 -or $received -notmatch '^200 ([0-9]+)(?:\.[0-9]+)?$') { return }
        $rate = [long]$Matches[1]
        $meta = [IO.File]::ReadAllText($file) | ConvertFrom-Json -ErrorAction Stop
        if (($Version -cne 'latest' -and $meta.version -cne $Version) -or $meta.name -cne $Name -or $meta.version -notmatch '^\d+\.\d+\.\d+' -or $meta.dist.integrity -cnotmatch '^sha512-[A-Za-z0-9+/]{86}==$') { return }
        return [pscustomobject]@{ Rate=$rate; Version=$meta.version; Integrity=$meta.dist.integrity }
    } catch [Management.Automation.PipelineStoppedException] { throw }
      catch [OperationCanceledException] { throw }
      catch {}
    finally { [IO.File]::Delete($file) }
}

function Get-JobsNpmPublicRegistry([string]$Npm, [string]$Directory, [string]$Name, [string]$Version) {
    if (![Environment]::SystemDirectory -or ![IO.Path]::IsPathRooted($Npm)) { return '' }
    $curl = Join-Path ([Environment]::SystemDirectory) 'curl.exe'
    $cli = Join-Path (Split-Path -Parent $Npm) 'node_modules/npm/bin/npm-cli.js'
    if (![IO.File]::Exists($curl) -or ![IO.File]::Exists($cli) -or !(Test-JobsNpmDefault $Npm $cli)) { return '' }
    $folder = [IO.DirectoryInfo]::new($Directory)
    while ($folder) {
        if (Test-Path -LiteralPath (Join-Path $folder.FullName '.npmrc')) { return '' }
        $folder = $folder.Parent
    }
    $official = 'https://registry.npmjs.org'
    $mirror = 'https://registry.npmmirror.com'
    $region = Get-JobsPublicRegion $curl
    $direct = Read-JobsNpmSample $curl $official $Name $Version
    if ($region -cne 'CN') { return $official }
    $other = Read-JobsNpmSample $curl $mirror $Name $Version
    if (!$other) { return '' }
    if (!$direct) { return $mirror }
    if ($direct.Version -cne $other.Version -or $direct.Integrity -cne $other.Integrity) { return '' }
    return @(Get-JobsPublicOrder $region $official $mirror $direct.Rate $other.Rate)[0]
}

function Test-Codex {
    $cli = Find-Codex
    if (!$cli -and !$Yes -and !$Check) {
        $npm = Find-Application 'npm.cmd'
        if ($npm) {
            $prefix = Invoke-Probe $npm @('prefix', '-g')
            $registry = Invoke-Probe $npm @('config', 'get', 'registry')
            if ($prefix.Code -ne 0 -or !$prefix.Text.Trim() -or $registry.Code -ne 0 -or !$registry.Text.Trim()) {
                Write-Step '无法核实 npm 安装目录或来源。请先安装 Codex CLI 再重试。' Yellow
                return $false
            }
            Write-Step "未检测到 Codex。安装来源  npm · @openai/codex  →  $($prefix.Text.Trim())"
            Write-Step '默认公开源按出口地区和实测速度选择，显式 npm 配置保持原样。'
            if (Confirm-Action '按回车安装 Codex，输入其他内容跳过。') {
                $options = @('install', '--global')
                if ($registry.Text.Trim() -ceq 'https://registry.npmjs.org/') {
                    $source = Get-JobsNpmPublicRegistry $npm (Get-Location).ProviderPath '@openai/codex' latest
                    if ($source) {
                        Write-Step $source Green
                        $options += '--registry=' + $source
                    }
                }
                $install = Invoke-Probe $npm ($options + '@openai/codex')
                if ($install.Code -ne 0) { Write-Step "npm 安装失败，退出码 $($install.Code)。" Red; return $false }
                $cli = Find-Codex
            }
        }
    }
    if (!$cli) {
        Write-Step '未找到 codex.exe。请安装 Codex CLI 后重新检查 https://developers.openai.com/codex/cli/' Yellow
        return $false
    }
    Write-Step "Codex CLI  $cli"
    $version = Invoke-Probe $cli @('--version')
    $helpText = Invoke-Probe $cli @('exec', '--help')
    if ($version.Code -ne 0 -or !$version.Text.Trim() -or $helpText.Code -ne 0 -or
        !$helpText.Text.Contains('--ignore-user-config') -or !$helpText.Text.Contains('--ephemeral')) {
        Write-Step 'Codex CLI 不可用或版本过旧，请升级后重试。' Yellow
        return $false
    }
    $login = Invoke-Probe $cli @('login', 'status')
    if ($login.Code -ne 0 -and !$Yes -and !$Check) {
        if (Confirm-Action '未确认登录。按回车启动 Codex 官方登录，输入其他内容跳过。') {
            & $cli login | Out-Host
            $result = $LASTEXITCODE
            if ($result -ne 0) { Write-Step "登录未完成，退出码 $result。" Red; return $false }
            $login = Invoke-Probe $cli @('login', 'status')
        }
    }
    if ($login.Code -ne 0) { Write-Step '请使用 codex login 完成账号登录。' Yellow; return $false }
    Write-Step 'Codex CLI 和登录检查通过，未发送模型请求。' Green
    return $true
}

function Start-Setup {
    Write-Step 'Jobs Inline Ask · WindowsOS' Green
    if (([int]$Check.IsPresent + [int]$Yes.IsPresent + [int]$Uninstall.IsPresent + [int]$Help.IsPresent) -gt 1) {
        Write-Step '每次仅支持一种模式。请用 -Help 查看帮助。' Red
        return 64
    }
    if ($Help) {
        Write-Step '-Check 只检查。-Yes 只免除扩展安装确认。-Uninstall 卸载扩展，需输入 YES。'
        return 0
    }
    if (!$Uninstall -and !$Check) {
        Write-Step '为当前用户的 VS Code 稳定版安装随包扩展。同版或新版保留。安装 Codex CLI 和登录需另行确认。' Green
    }
    if (!$Check) {
        $log = Join-Path ([IO.Path]::GetTempPath()) "JobsInlineAsk-WindowsOS-$([guid]::NewGuid().ToString('N')).log"
        Write-Step "本次日志  $log" Green
        if ($Uninstall) {
            if (!(Confirm-Action '仅卸载 Jobs Inline Ask，保留 Codex、账号及项目文件。输入 YES 确认，直接回车取消。' 'YES')) { return 2 }
        } elseif (!$Yes) {
            if ([Console]::IsInputRedirected -or [Console]::IsOutputRedirected) { return 2 }
            do {
                Write-Step '按回车继续，Ctrl+C 取消。' Red -Question -NoNewline
                $answer = [Console]::ReadLine()
                if ($null -eq $answer) { return 2 }
            } until ($answer.Length -eq 0)
        }
        $script:LogPath = $log
    } else { Write-Step '只检查当前环境，不安装、不登录、不写入安装日志。' }

    Assert-LocalItem $PSScriptRoot $true
    Assert-LocalItem $PSCommandPath $false
    if (!$Uninstall) {
        $release = Get-VerifiedRelease
        Write-Step "安装文件  $($release.File)  v$($release.Version)"
    }
    $editor = Find-Editor
    $current = Get-InstalledVersion $editor
    if ($Uninstall) {
        if (!$current) { Write-Step '未安装 Jobs Inline Ask。' Green; return 0 }
        $removed = Invoke-Probe $editor @('--uninstall-extension', $script:ExtensionId)
        Assert-Success $removed.Code '卸载扩展'
        if (Get-InstalledVersion $editor) { throw '卸载后扩展仍在列表中，请检查 VS Code。' }
        Write-Step '已卸载 Jobs Inline Ask。' Green
        return 0
    }
    if ($current -and $current -ge $release.Version) {
        Write-Step "已安装 v$current，保留现有版本。" Green
    } elseif ($Check) {
        Write-Step "扩展未安装或版本低于 v$($release.Version)。" Yellow
        return 4
    } else {
        Write-Step "正在安装 $script:ExtensionId v$($release.Version)…"
        # 使用固定相对参数，避免 code.cmd 二次解析包目录里的特殊字符。
        Push-Location -LiteralPath (Split-Path -Parent $release.File)
        try { $installed = Invoke-Probe $editor @('--install-extension', '.\JobsInlineAsk.vsix') }
        finally { Pop-Location }
        Assert-Success $installed.Code '安装扩展'
        $current = Get-InstalledVersion $editor
        if ($current -ne $release.Version) { throw '安装回读未发现目标版本，请检查 VS Code 的扩展列表。' }
        Write-Step "已安装并验证 $script:ExtensionId v$current。" Green
    }
    try { $ready = Test-Codex } catch { $ready = $false }
    if (!$ready) { Write-Step '扩展已就绪，Codex 尚未就绪。请检查 CLI 安装位置与登录状态。' Yellow; return 3 }
    Write-Step '在受信任的本地项目中输入 // ?? 或 //trOr？ ，看到灰字后按 Tab 接受，Esc 取消。' Green
    return 0
}

try { exit (Start-Setup) }
catch {
    Write-Step "操作失败。$($_.Exception.Message)" Red
    exit $script:FailureCode
}
