#!/usr/bin/env bash
#
# notify.sh — Sanmao-Notify 通知脚本 (macOS / Linux / WSL)
#
# 由 AI 工具钩子调用，将 event 和 tool 参数传递给 Node.js 处理。
# 同时支持直接发送通知（不依赖 Node.js）以提供更快的响应。
#
# 用法:
#   notify.sh <event> <tool>
#   echo '{"cwd":"/path/to/project"}' | notify.sh <event> <tool>
#
# 环境变量:
#   SANMAO_NOTIFY_DEBUG=1  启用调试输出

set -euo pipefail

EVENT="${1:-Stop}"
TOOL="${2:-unknown}"
CONFIG_DIR="${HOME}/.sanmao-notify"
MUTE_FILE="${CONFIG_DIR}/.disabled"
CONFIG_FILE="${CONFIG_DIR}/config.json"

# ---- 静音检查 ----
if [ -f "$MUTE_FILE" ]; then
    exit 0
fi

# ---- 读取 stdin (钩子可能传入 JSON 上下文) ----
STDIN_DATA=""
if [ ! -t 0 ]; then
    STDIN_DATA=$(cat 2>/dev/null || echo "")
fi

# ---- 解析项目名称 ----
PROJECT_NAME=""
if [ -n "$STDIN_DATA" ]; then
    # 尝试从 JSON 中提取 cwd
    CWD=$(echo "$STDIN_DATA" | grep -o '"cwd"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*"cwd"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/' 2>/dev/null || echo "")
    if [ -n "$CWD" ]; then
        PROJECT_NAME=$(basename "$CWD" 2>/dev/null || echo "")
    fi
elif [ -n "${CLAUDE_PROJECT_DIR:-}" ]; then
    PROJECT_NAME=$(basename "$CLAUDE_PROJECT_DIR" 2>/dev/null || echo "")
fi

# ---- 获取通知消息 (中文) ----
get_title() {
    case "$EVENT" in
        Stop)             echo "Claude Code" ;;
        idle_prompt)      echo "AI 助手等待中" ;;
        permission_prompt) echo "权限请求" ;;
        auth_success)     echo "认证成功" ;;
        elicitation_dialog) echo "输入请求" ;;
        SubagentStart)    echo "子代理已启动" ;;
        SubagentStop)     echo "子代理已完成" ;;
        TeammateIdle)     echo "队友等待中" ;;
        TaskCreated)      echo "任务已创建" ;;
        TaskCompleted)    echo "任务已完成" ;;
        test)             echo "测试通知" ;;
        *)                echo "Sanmao-Notify" ;;
    esac
}

get_message() {
    local prefix=""
    [ -n "$PROJECT_NAME" ] && prefix="【${PROJECT_NAME}】"

    case "$EVENT" in
        Stop)             echo "${prefix}任务已完成，请查看终端输出" ;;
        idle_prompt)      echo "${prefix}AI 助手已完成当前任务，正在等待您的下一步指令" ;;
        permission_prompt) echo "${prefix}AI 助手需要您的授权来执行工具操作" ;;
        auth_success)     echo "${prefix}认证操作已成功完成" ;;
        elicitation_dialog) echo "${prefix}MCP 工具需要您提供额外信息" ;;
        SubagentStart)    echo "${prefix}子代理已开始执行任务" ;;
        SubagentStop)     echo "${prefix}子代理任务执行完毕" ;;
        TeammateIdle)     echo "${prefix}队友代理已进入空闲状态" ;;
        TaskCreated)      echo "${prefix}新的团队任务已创建" ;;
        TaskCompleted)    echo "${prefix}团队任务已完成" ;;
        test)             echo "如果您看到这条通知，说明 sanmao-notify 已成功配置！" ;;
        *)                echo "${prefix}来自 AI 编程助手的通知" ;;
    esac
}

TITLE=$(get_title)
MESSAGE=$(get_message)

# ---- 检查提醒类型是否启用 ----
is_alert_enabled() {
    if [ ! -f "$CONFIG_FILE" ]; then
        # 无配置文件，使用默认值：仅 idle_prompt 启用
        case "$EVENT" in
            Stop|idle_prompt) return 0 ;;
            *) return 1 ;;
        esac
    fi

    # 使用 grep 快速检查（避免依赖 jq）
    # 在 alerts 对象中查找事件类型
    if grep -q "\"${EVENT}\"[[:space:]]*:[[:space:]]*true" "$CONFIG_FILE" 2>/dev/null; then
        return 0
    fi
    return 1
}

# Stop 事件始终允许
if [ "$EVENT" != "Stop" ] && [ "$EVENT" != "test" ]; then
    if ! is_alert_enabled; then
        [ "${SANMAO_NOTIFY_DEBUG:-0}" = "1" ] && echo "[sanmao-notify] 提醒类型 '$EVENT' 未启用，跳过" >&2
        exit 0
    fi
fi

# ---- 发送桌面通知 ----
send_notification() {
    case "$(uname -s)" in
        Darwin)
            # macOS — 使用 osascript 调用原生通知中心
            # 转义特殊字符
            local escaped_title="${TITLE//\"/\\\"}"
            local escaped_msg="${MESSAGE//\"/\\\"}"
            osascript -e "display notification \"$escaped_msg\" with title \"$escaped_title\"" 2>/dev/null || true
            ;;
        Linux)
            # Linux/WSL — 使用 notify-send
            if command -v notify-send &>/dev/null; then
                notify-send -u normal -a "Sanmao-Notify" "$TITLE" "$MESSAGE" 2>/dev/null || true
            else
                [ "${SANMAO_NOTIFY_DEBUG:-0}" = "1" ] && echo "[sanmao-notify] notify-send 未安装" >&2
            fi
            ;;
        *)
            # 其他平台 — 尝试通过 Node.js 发送
            if command -v node &>/dev/null; then
                node -e "
                    const { sendNotification } = require('${HOME}/.sanmao-notify/node_modules/sanmao-notify/lib/notify.js');
                    sendNotification('$EVENT', { tool: '$TOOL', projectName: '$PROJECT_NAME' });
                " 2>/dev/null || true
            fi
            ;;
    esac
}

# ---- 播放声音 (如果启用) ----
play_sound_if_enabled() {
    if [ "$EVENT" != "Stop" ] && [ "$EVENT" != "SubagentStop" ]; then
        return
    fi

    if [ ! -f "$CONFIG_FILE" ]; then
        return
    fi

    # 检查声音是否启用
    if ! grep -q '"enabled"\s*:\s*true' "$CONFIG_FILE" 2>/dev/null; then
        return
    fi

    # 获取声音文件路径
    local sound_file="${HOME}/.sanmao-notify/sounds/default.mp3"
    if [ -f "$sound_file" ]; then
        case "$(uname -s)" in
            Darwin) afplay "$sound_file" 2>/dev/null || true ;;
            Linux)  paplay "$sound_file" 2>/dev/null || aplay "$sound_file" 2>/dev/null || true ;;
        esac
    fi
}

# ---- 语音播报 (如果启用) ----
speak_if_enabled() {
    if [ "$EVENT" != "Stop" ] && [ "$EVENT" != "SubagentStop" ]; then
        return
    fi

    if [ ! -f "$CONFIG_FILE" ]; then
        return
    fi

    # 检查语音是否启用
    if ! grep -q '"voice"\s*:\s*{[^}]*"enabled"\s*:\s*true' "$CONFIG_FILE" 2>/dev/null; then
        return
    fi

    local voice_msg=""
    case "$EVENT" in
        Stop)         voice_msg="任务完成，请查看结果" ;;
        SubagentStop) voice_msg="子代理任务已完成" ;;
    esac

    if [ -n "$voice_msg" ]; then
        case "$(uname -s)" in
            Darwin)
                say -v Ting-Ting "$voice_msg" 2>/dev/null || say "$voice_msg" 2>/dev/null || true
                ;;
            Linux)
                espeak-ng -v zh "$voice_msg" 2>/dev/null || true
                ;;
        esac
    fi
}

# ---- 主流程 ----
send_notification
play_sound_if_enabled
speak_if_enabled

[ "${SANMAO_NOTIFY_DEBUG:-0}" = "1" ] && echo "[sanmao-notify] event=$EVENT tool=$TOOL project=$PROJECT_NAME" >&2

exit 0
