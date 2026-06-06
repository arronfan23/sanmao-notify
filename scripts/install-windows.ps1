# install-windows.ps1 — Sanmao-Notify Windows 一键安装脚本
#
# 用法 (PowerShell 管理员终端):
#   irm https://raw.githubusercontent.com/sanmao-notify/sanmao-notify/main/scripts/install-windows.ps1 | iex
#
# 或:
#   npm install -g sanmao-notify
#   sm on
#
# 功能:
#   1. 检查 Node.js 环境
#   2. 通过 npm 安装 sanmao-notify
#   3. 自动启用通知
#   4. 发送测试通知

param(
    [switch]$SkipNpmCheck,
    [switch]$Force
)

$ErrorActionPreference = "Stop"
$Host.UI.RawUI.WindowTitle = "Sanmao-Notify 安装程序"

# ---- 颜色输出 ----
function Write-Color {
    param([string]$Color, [string]$Text)
    switch ($Color) {
        "Green"  { Write-Host $Text -ForegroundColor Green }
        "Red"    { Write-Host $Text -ForegroundColor Red }
        "Yellow" { Write-Host $Text -ForegroundColor Yellow }
        "Cyan"   { Write-Host $Text -ForegroundColor Cyan }
        default  { Write-Host $Text }
    }
}

Write-Host ""
Write-Color "Cyan" "╔═══════════════════════════════════════╗"
Write-Color "Cyan" "║   Sanmao-Notify 中文桌面通知         ║"
Write-Color "Cyan" "║   Windows 安装脚本                     ║"
Write-Color "Cyan" "╚═══════════════════════════════════════╝"
Write-Host ""

# ---- 检测 Windows 版本 ----
$winVer = [System.Environment]::OSVersion.Version
Write-Color "Cyan" "检测到平台: Windows $($winVer.Major).$($winVer.Minor)"
Write-Color "Cyan" "PowerShell:   $($PSVersionTable.PSVersion)"

# Windows 10+ 支持原生 Toast 通知
if ($winVer.Major -lt 10) {
    Write-Color "Yellow" "警告: Windows 10+ 推荐以获得最佳通知体验"
}

# ---- 检查 Node.js ----
if (-not $SkipNpmCheck) {
    $nodeVersion = $null
    try {
        $nodeVersion = (node -v 2>&1) -replace 'v', ''
    } catch {
        Write-Color "Red" "错误: 未检测到 Node.js"
        Write-Host ""
        Write-Host "请先安装 Node.js (>= 14.0.0):"
        Write-Host "  winget install OpenJS.NodeJS.LTS"
        Write-Host "  或访问 https://nodejs.org/ 下载安装"
        Write-Host ""
        exit 1
    }

    $nodeMajor = [int]($nodeVersion.Split('.')[0])
    Write-Color "Cyan" "Node.js 版本: v$nodeVersion"

    if ($nodeMajor -lt 14) {
        Write-Color "Yellow" "警告: Node.js >= 14 推荐"
    }

    # ---- 检查 npm ----
    try {
        $npmVersion = npm -v 2>&1
        Write-Color "Cyan" "npm 版本:     v$npmVersion"
    } catch {
        Write-Color "Red" "错误: 未检测到 npm"
        exit 1
    }
}

# ---- 检查系统功能 ----
Write-Host ""
Write-Color "Cyan" "检查系统功能..."

# Toast 通知支持
try {
    [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
    Write-Color "Green" "  Toast 通知: ✓ 支持"
} catch {
    Write-Color "Yellow" "  Toast 通知: ✗ 需要 Windows 10+"
}

# 中文语音支持
try {
    Add-Type -AssemblyName System.Speech
    $synthesizer = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $zhVoice = $synthesizer.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Name -like "*Hui*" -or $_.VoiceInfo.Name -like "*Chinese*" } | Select-Object -First 1
    if ($zhVoice) {
        Write-Color "Green" "  中文语音:   ✓ $($zhVoice.VoiceInfo.Name)"
    } else {
        Write-Color "Yellow" "  中文语音:   ✗ 未安装中文语音包"
        Write-Host "              (可在 Windows 设置中添加中文语音)"
    }
    $synthesizer.Dispose()
} catch {
    Write-Color "Yellow" "  中文语音:   ✗ 不支持"
}

# ---- 安装 ----
Write-Host ""
Write-Color "Cyan" "正在安装 sanmao-notify..."

$globalNpmRoot = $null
try {
    $globalNpmRoot = npm root -g 2>&1
} catch {
    # 忽略
}

if ($globalNpmRoot -and (Test-Path "$globalNpmRoot\sanmao-notify")) {
    Write-Color "Yellow" "sanmao-notify 已安装，正在更新..."
}

try {
    npm install -g sanmao-notify@latest 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "npm install failed"
    }
    Write-Color "Green" "✓ 安装完成"
} catch {
    Write-Color "Yellow" "从 npm 安装失败。请手动安装:"
    Write-Host "  npm install -g sanmao-notify"
    if (-not $Force) {
        exit 1
    }
}

# ---- 启用通知 ----
Write-Host ""
Write-Color "Cyan" "正在启用中文桌面通知..."

try {
    sm on 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Color "Green" "✓ 通知已启用"
    } else {
        throw "sm on failed"
    }
} catch {
    try {
        sanmao-notify on 2>&1 | Out-Null
        Write-Color "Green" "✓ 通知已启用"
    } catch {
        Write-Color "Yellow" "警告: 自动启用失败，请手动运行 'sm on'"
    }
}

# ---- 发送测试通知 ----
Write-Host ""
Write-Color "Cyan" "发送测试通知..."

try {
    sm test 2>&1 | Out-Null
} catch {
    try {
        node -e "require('sanmao-notify').sendTestNotification()" 2>&1 | Out-Null
    } catch {
        # 忽略
    }
}

# ---- 完成 ----
Write-Host ""
Write-Color "Green" "╔═══════════════════════════════════════╗"
Write-Color "Green" "║   ✓ Sanmao-Notify 安装完成！         ║"
Write-Color "Green" "╚═══════════════════════════════════════╝"
Write-Host ""
Write-Host "  快速开始:"
Write-Host ""
Write-Color "Cyan" "    sm on              启用所有工具的桌面通知"
Write-Color "Cyan" "    sm test            发送测试通知"
Write-Color "Cyan" "    sm status          查看完整状态"
Write-Color "Cyan" "    sm voice on        启用中文语音播报"
Write-Color "Cyan" "    sm sound on        启用通知声音"
Write-Color "Cyan" "    smp on             为当前项目启用通知"
Write-Color "Cyan" "    sm off             禁用所有通知"
Write-Host ""
Write-Host "按任意键退出..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

exit 0
