# notify.ps1 — Sanmao-Notify Windows 通知脚本
#
# 由 AI 工具钩子调用，使用 Windows Toast 通知发送中文桌面通知。
#
# 用法:
#   powershell -File notify.ps1 <event> <tool>
#
# 环境变量:
#   $env:SANMAO_NOTIFY_DEBUG = "1"  启用调试输出

param(
    [string]$Event = "Stop",
    [string]$Tool = "unknown"
)

$ErrorActionPreference = "SilentlyContinue"

# ---- 静音检查 ----
$ConfigDir = "$env:USERPROFILE\.sanmao-notify"
$MuteFile = "$ConfigDir\.disabled"
if (Test-Path $MuteFile) {
    exit 0
}

# ---- 读取 stdin (钩子可能传入 JSON 上下文) ----
$StdInData = ""
try {
    if (-not [Console]::IsInputRedirected) {
        # 无 stdin 输入
    } else {
        $StdInData = [Console]::In.ReadToEnd()
    }
} catch {
    # 忽略 stdin 读取错误
}

# ---- 解析项目名称 ----
$ProjectName = ""
if ($StdInData) {
    try {
        $json = $StdInData | ConvertFrom-Json
        if ($json.cwd) {
            $ProjectName = Split-Path $json.cwd -Leaf
        }
    } catch {
        # JSON 解析失败
    }
}

if (-not $ProjectName -and $env:CLAUDE_PROJECT_DIR) {
    $ProjectName = Split-Path $env:CLAUDE_PROJECT_DIR -Leaf
}

# ---- 获取通知消息 (中文) ----
function Get-Title {
    switch ($Event) {
        "Stop"                { return "Claude Code" }
        "idle_prompt"         { return "AI 助手等待中" }
        "permission_prompt"   { return "权限请求" }
        "auth_success"        { return "认证成功" }
        "elicitation_dialog"  { return "输入请求" }
        "SubagentStart"       { return "子代理已启动" }
        "SubagentStop"        { return "子代理已完成" }
        "TeammateIdle"        { return "队友等待中" }
        "TaskCreated"         { return "任务已创建" }
        "TaskCompleted"       { return "任务已完成" }
        "test"                { return "测试通知" }
        default               { return "Sanmao-Notify" }
    }
}

function Get-Message {
    $prefix = ""
    if ($ProjectName) {
        $prefix = "【${ProjectName}】"
    }

    switch ($Event) {
        "Stop"                { return "${prefix}任务已完成，请查看终端输出" }
        "idle_prompt"         { return "${prefix}AI 助手已完成当前任务，正在等待您的下一步指令" }
        "permission_prompt"   { return "${prefix}AI 助手需要您的授权来执行工具操作" }
        "auth_success"        { return "${prefix}认证操作已成功完成" }
        "elicitation_dialog"  { return "${prefix}MCP 工具需要您提供额外信息" }
        "SubagentStart"       { return "${prefix}子代理已开始执行任务" }
        "SubagentStop"        { return "${prefix}子代理任务执行完毕" }
        "TeammateIdle"        { return "${prefix}队友代理已进入空闲状态" }
        "TaskCreated"         { return "${prefix}新的团队任务已创建" }
        "TaskCompleted"       { return "${prefix}团队任务已完成" }
        "test"                { return "如果您看到这条通知，说明 sanmao-notify 已成功配置！" }
        default               { return "${prefix}来自 AI 编程助手的通知" }
    }
}

$Title = Get-Title
$Message = Get-Message

# ---- 检查提醒类型是否启用 ----
function Test-AlertEnabled {
    $ConfigFile = "$ConfigDir\config.json"
    if (-not (Test-Path $ConfigFile)) {
        # 默认仅 idle_prompt 启用
        return ($Event -eq "Stop" -or $Event -eq "idle_prompt")
    }

    try {
        $config = Get-Content $ConfigFile -Raw | ConvertFrom-Json
        if ($config.alerts.$Event -eq $true) {
            return $true
        }
    } catch {
        # 配置读取失败
    }
    return $false
}

if ($Event -ne "Stop" -and $Event -ne "test") {
    if (-not (Test-AlertEnabled)) {
        if ($env:SANMAO_NOTIFY_DEBUG -eq "1") {
            Write-Host "[sanmao-notify] 提醒类型 '$Event' 未启用，跳过"
        }
        exit 0
    }
}

# ---- 发送 Windows Toast 通知 ----
function Send-ToastNotification {
    try {
        # 加载 Windows.UI.Notifications 程序集
        [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null

        # 获取 Toast 模板 (ToastGeneric 类型)
        $template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent(1)

        # 设置标题和内容
        $textNodes = $template.GetElementsByTagName("text")
        $textNodes.Item(0).InnerText = $Title
        $textNodes.Item(1).InnerText = $Message

        # 创建 Toast 通知
        $toast = [Windows.UI.Notifications.ToastNotification]::new($template)
        $toast.ExpirationTime = [DateTime]::Now.AddSeconds(15)

        # 获取通知器
        $appId = "Sanmao-Notify"
        $notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId)

        # 显示通知
        $notifier.Show($toast)

        if ($env:SANMAO_NOTIFY_DEBUG -eq "1") {
            Write-Host "[sanmao-notify] Toast 通知已发送: $Title - $Message"
        }
    } catch {
        # 回退方案: 短暂闪烁任务栏
        try {
            $null = [System.Reflection.Assembly]::LoadWithPartialName("System.Windows.Forms")
            [System.Windows.Forms.SendKeys]::SendWait("")
        } catch {
            # 完全失败
        }

        if ($env:SANMAO_NOTIFY_DEBUG -eq "1") {
            Write-Host "[sanmao-notify] Toast 通知发送失败: $_"
        }
    }
}

# ---- 播放声音 ----
function Play-SoundIfEnabled {
    if ($Event -ne "Stop" -and $Event -ne "SubagentStop") {
        return
    }

    $ConfigFile = "$ConfigDir\config.json"
    if (-not (Test-Path $ConfigFile)) {
        return
    }

    try {
        $config = Get-Content $ConfigFile -Raw | ConvertFrom-Json
        if ($config.sound.enabled -ne $true) {
            return
        }

        $soundFile = if ($config.sound.file) { $config.sound.file } else { "$ConfigDir\sounds\default.mp3" }
        if (Test-Path $soundFile) {
            (New-Object Media.SoundPlayer $soundFile).PlaySync()
        }
    } catch {
        # 声音播放失败不影响通知
    }
}

# ---- 语音播报 ----
function Speak-IfEnabled {
    if ($Event -ne "Stop" -and $Event -ne "SubagentStop") {
        return
    }

    $ConfigFile = "$ConfigDir\config.json"
    if (-not (Test-Path $ConfigFile)) {
        return
    }

    try {
        $config = Get-Content $ConfigFile -Raw | ConvertFrom-Json
        if ($config.voice.enabled -ne $true) {
            return
        }

        $voiceMsg = switch ($Event) {
            "Stop"         { "任务完成，请查看结果" }
            "SubagentStop" { "子代理任务已完成" }
            default        { "" }
        }

        if ($voiceMsg) {
            Add-Type -AssemblyName System.Speech
            $synthesizer = New-Object System.Speech.Synthesis.SpeechSynthesizer
            # 尝试选择中文语音
            $zhVoice = $synthesizer.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Name -like "*Hui*" -or $_.VoiceInfo.Name -like "*Chinese*" } | Select-Object -First 1
            if ($zhVoice) {
                $synthesizer.SelectVoice($zhVoice.VoiceInfo.Name)
            }
            $synthesizer.Speak($voiceMsg)
            $synthesizer.Dispose()
        }
    } catch {
        # 语音播报失败不影响通知
    }
}

# ---- 主流程 ----
Send-ToastNotification
Play-SoundIfEnabled
Speak-IfEnabled

if ($env:SANMAO_NOTIFY_DEBUG -eq "1") {
    Write-Host "[sanmao-notify] event=$Event tool=$Tool project=$ProjectName"
}

exit 0
