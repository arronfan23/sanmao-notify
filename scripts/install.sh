#!/usr/bin/env bash
#
# install.sh — Sanmao-Notify 一键安装脚本 (macOS / Linux / WSL)
#
# 用法:
#   curl -sSL https://raw.githubusercontent.com/sanmao-notify/sanmao-notify/main/scripts/install.sh | bash
#   # 或
#   npm install -g sanmao-notify && sm on
#
# 功能:
#   1. 检查 Node.js 环境
#   2. 通过 npm 安装 sanmao-notify
#   3. 自动启用通知
#   4. 发送测试通知

set -euo pipefail

# ---- 颜色输出 ----
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo ""
echo -e "${CYAN}╔═══════════════════════════════════════╗${NC}"
echo -e "${CYAN}║   Sanmao-Notify 中文桌面通知         ║${NC}"
echo -e "${CYAN}║   安装脚本 (macOS / Linux / WSL)       ║${NC}"
echo -e "${CYAN}╚═══════════════════════════════════════╝${NC}"
echo ""

# ---- 检测平台 ----
OS="$(uname -s)"
case "$OS" in
    Darwin)  PLATFORM="macOS" ;;
    Linux)   PLATFORM="Linux" ;;
    *)       echo -e "${RED}不支持的操作系统: $OS${NC}"; exit 1 ;;
esac
echo -e "${CYAN}检测到平台:${NC} $PLATFORM"

# ---- 检查 Node.js ----
if ! command -v node &>/dev/null; then
    echo -e "${RED}错误: 未检测到 Node.js${NC}"
    echo ""
    echo "请先安装 Node.js (>= 14.0.0):"
    echo "  macOS:  brew install node"
    echo "  Linux:  curl -fsSL https://deb.nodesource.com/setup_lts.x | bash - && apt-get install -y nodejs"
    echo ""
    echo "或访问 https://nodejs.org/ 下载安装"
    exit 1
fi

NODE_VERSION=$(node -v | sed 's/v//' | cut -d. -f1)
echo -e "${CYAN}Node.js 版本:${NC} $(node -v)"

if [ "$NODE_VERSION" -lt 14 ]; then
    echo -e "${YELLOW}警告: Node.js >= 14 推荐，当前版本可能不兼容${NC}"
fi

# ---- 检查 npm ----
if ! command -v npm &>/dev/null; then
    echo -e "${RED}错误: 未检测到 npm${NC}"
    exit 1
fi

# ---- 检查可选依赖 ----
echo ""
echo -e "${CYAN}检查系统依赖...${NC}"

case "$OS" in
    Darwin)
        echo -e "  macOS 通知中心: ${GREEN}✓ 内置支持${NC}"
        # 检查 say 命令 (用于语音)
        if command -v say &>/dev/null; then
            echo -e "  中文语音播报:   ${GREEN}✓ 支持 (say -v Ting-Ting)${NC}"
        else
            echo -e "  中文语音播报:   ${YELLOW}✗ 不支持${NC}"
        fi
        ;;
    Linux)
        if command -v notify-send &>/dev/null; then
            echo -e "  桌面通知:       ${GREEN}✓ notify-send 已安装${NC}"
        else
            echo -e "  桌面通知:       ${YELLOW}✗ 需要安装 libnotify-bin${NC}"
            echo -e "                  sudo apt-get install libnotify-bin"
        fi
        if command -v espeak-ng &>/dev/null; then
            echo -e "  中文语音播报:   ${GREEN}✓ espeak-ng 已安装${NC}"
        else
            echo -e "  中文语音播报:   ${YELLOW}✗ 可选安装 espeak-ng${NC}"
            echo -e "                  sudo apt-get install espeak-ng"
        fi
        ;;
esac

# ---- 安装 ----
echo ""
echo -e "${CYAN}正在安装 sanmao-notify ...${NC}"

INSTALL_DIR=""
if [ -d "$(npm root -g 2>/dev/null)/sanmao-notify" ] 2>/dev/null; then
    echo -e "${YELLOW}sanmao-notify 已安装，正在更新...${NC}"
    npm install -g sanmao-notify@latest 2>/dev/null || {
        echo -e "${YELLOW}从 npm 安装失败，尝试从本地安装...${NC}"
        # 如果 npm registry 不可达，尝试从源码安装
        TMPDIR=$(mktemp -d)
        git clone https://github.com/sanmao-notify/sanmao-notify.git "$TMPDIR" 2>/dev/null || {
            echo -e "${RED}安装失败: 无法获取 sanmao-notify${NC}"
            echo "请手动安装: npm install -g sanmao-notify"
            exit 1
        }
        cd "$TMPDIR" && npm install -g . 2>/dev/null || {
            echo -e "${RED}安装失败${NC}"
            rm -rf "$TMPDIR"
            exit 1
        }
        rm -rf "$TMPDIR"
    }
else
    npm install -g sanmao-notify@latest 2>/dev/null || {
        echo -e "${YELLOW}从 npm 安装失败，请手动安装:${NC}"
        echo "  npm install -g sanmao-notify"
        exit 1
    }
fi

echo -e "${GREEN}✓ 安装完成${NC}"

# ---- 启用通知 ----
echo ""
echo -e "${CYAN}正在启用中文桌面通知...${NC}"
sm on 2>/dev/null || sanmao-notify on 2>/dev/null || {
    echo -e "${YELLOW}警告: 自动启用失败，请手动运行 'sm on'${NC}"
}

# ---- 完成 ----
echo ""
echo -e "${GREEN}╔═══════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   ✓ Sanmao-Notify 安装完成！         ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════╝${NC}"
echo ""
echo -e "  快速开始:"
echo -e "    ${CYAN}sm on${NC}            启用所有工具的桌面通知"
echo -e "    ${CYAN}sm test${NC}          发送测试通知"
echo -e "    ${CYAN}sm status${NC}        查看完整状态"
echo -e "    ${CYAN}sm alerts list${NC}   查看提醒类型"
echo -e "    ${CYAN}sm voice on${NC}      启用中文语音播报"
echo -e "    ${CYAN}sm sound on${NC}      启用通知声音"
echo -e "    ${CYAN}smp on${NC}           为当前项目启用通知"
echo -e "    ${CYAN}sm off${NC}           禁用所有通知"
echo ""

exit 0
