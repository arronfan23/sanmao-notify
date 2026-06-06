/**
 * hooks.js — Hook 安装与管理
 *
 * 为 Claude Code、OpenAI Codex 和 Google Gemini CLI 安装事件钩子。
 * 钩子在任务完成、等待输入等关键事件时触发桌面通知。
 *
 * 支持的 AI 工具:
 *   - Claude Code:  ~/.claude/settings.json
 *   - Codex:         ~/.codex/config.toml
 *   - Gemini CLI:    ~/.gemini/settings.json
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { toolConfigPaths, projectConfigPath, PLATFORM } = require('./platform');
const { isGloballyEnabled, isProjectEnabled } = require('./config');

const SCRIPT_EXT = PLATFORM === 'win32' ? '.ps1' : '.sh';
const NOTIFY_SCRIPT = `notify${SCRIPT_EXT}`;

/** 构建完整的通知脚本调用命令（根据工具和项目上下文） */
function buildHookCommand(tool, hookEvent) {
  const scriptDir = path.resolve(__dirname, '..', 'scripts');
  const scriptPath = path.join(scriptDir, NOTIFY_SCRIPT);

  // 钩子脚本接受参数: <event> <tool>
  const args = `${hookEvent} ${tool}`;

  if (PLATFORM === 'win32') {
    return `powershell -NoProfile -ExecutionPolicy Bypass -File "${scriptPath}" ${args}`;
  }
  return `bash "${scriptPath}" ${args}`;
}

/** 为 Claude Code 构建 hooks 配置 */
function buildClaudeHooks() {
  const cmd = (event) => buildHookCommand('claude', event);

  return {
    // Stop 钩子 — Claude 完成响应时触发
    Stop: [
      {
        matcher: '',
        hooks: [{ type: 'command', command: cmd('Stop') }]
      }
    ],
    // Notification 钩子 — 各种通知事件
    Notification: [
      {
        matcher: 'idle_prompt',
        hooks: [{ type: 'command', command: cmd('idle_prompt') }]
      },
      {
        matcher: 'permission_prompt',
        hooks: [{ type: 'command', command: cmd('permission_prompt') }]
      },
      {
        matcher: 'auth_success',
        hooks: [{ type: 'command', command: cmd('auth_success') }]
      },
      {
        matcher: 'elicitation_dialog',
        hooks: [{ type: 'command', command: cmd('elicitation_dialog') }]
      }
    ],
    // SubagentStop 钩子 — 子代理完成
    SubagentStop: [
      {
        matcher: '',
        hooks: [{ type: 'command', command: cmd('SubagentStop') }]
      }
    ],
    // SubagentStart 钩子 — 子代理启动
    SubagentStart: [
      {
        matcher: '',
        hooks: [{ type: 'command', command: cmd('SubagentStart') }]
      }
    ]
  };
}

/** 安装钩子到 Claude Code */
function installClaudeHooks() {
  const paths = toolConfigPaths().claude;
  let installed = false;

  for (const configPath of paths) {
    // 确保目录存在
    const dir = path.dirname(configPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    let settings = {};
    if (fs.existsSync(configPath)) {
      try {
        settings = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      } catch (_) {
        settings = {};
      }
    }

    // 保存现有 hooks 并与 CN hooks 合并（追加而非覆盖）
    const existingHooks = settings.hooks || {};
    const smHooks = buildClaudeHooks();

    // 合并 hooks：对于每个事件类型，将 CN 钩子追加到用户现有钩子之后
    const mergedHooks = { ...existingHooks };
    for (const [event, smEntries] of Object.entries(smHooks)) {
      if (mergedHooks[event] && Array.isArray(mergedHooks[event])) {
        mergedHooks[event] = [...mergedHooks[event], ...smEntries];
      } else {
        mergedHooks[event] = smEntries;
      }
    }
    settings.hooks = mergedHooks;

    fs.writeFileSync(configPath, JSON.stringify(settings, null, 2), 'utf-8');
    installed = true;
  }

  return installed;
}

/** 从 Claude Code 配置中移除 hooks */
function uninstallClaudeHooks() {
  const paths = toolConfigPaths().claude;
  for (const configPath of paths) {
    if (!fs.existsSync(configPath)) continue;

    let settings;
    try {
      settings = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch (_) {
      continue;
    }

    if (!settings.hooks) continue;

    // 移除 sanmao-notify 相关的 hooks（保留用户其他 hooks）
    const smEvents = ['Stop', 'Notification', 'SubagentStop', 'SubagentStart'];
    let removed = false;
    for (const event of smEvents) {
      if (settings.hooks[event]) {
        // 移除包含 sanmao-notify 脚本的 hook 条目
        settings.hooks[event] = settings.hooks[event].filter(entry => {
          if (entry.hooks) {
            entry.hooks = entry.hooks.filter(h => {
              const cmd = h.command || '';
              return !cmd.includes('sanmao-notify') && !cmd.includes('notify.sh') && !cmd.includes('notify.ps1');
            });
            return entry.hooks.length > 0;
          }
          return true;
        });
        if (settings.hooks[event].length === 0) {
          delete settings.hooks[event];
          removed = true;
        }
      }
    }

    // 清理空的 hooks 对象
    if (Object.keys(settings.hooks).length === 0) {
      delete settings.hooks;
    }

    fs.writeFileSync(configPath, JSON.stringify(settings, null, 2), 'utf-8');
  }
}

/** 为 Codex 安装钩子 */
function installCodexHooks() {
  const configPaths = toolConfigPaths().codex;
  let installed = false;

  for (const configPath of configPaths) {
    const dir = path.dirname(configPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    let toml = '';
    if (fs.existsSync(configPath)) {
      toml = fs.readFileSync(configPath, 'utf-8');
    }

    const stopCmd = buildHookCommand('codex', 'Stop');
    const notifyCmd = buildHookCommand('codex', 'idle_prompt');

    // Codex 使用 TOML 格式的 hooks
    const hooksSection = `
# === Sanmao-Notify 中文通知 (自动生成) ===
[hooks]
Stop = "${stopCmd}"
Notification = "${notifyCmd}"
# === 结束 ===
`;

    if (!toml.includes('Sanmao-Notify')) {
      toml += hooksSection;
    }

    fs.writeFileSync(configPath, toml, 'utf-8');
    installed = true;
  }

  return installed;
}

/** 从 Codex 配置中移除 hooks */
function uninstallCodexHooks() {
  const configPaths = toolConfigPaths().codex;
  for (const configPath of configPaths) {
    if (!fs.existsSync(configPath)) continue;
    let toml = fs.readFileSync(configPath, 'utf-8');

    // 移除 sanmao-notify 区块
    const startMarker = '# === Sanmao-Notify';
    const endMarker = '# === 结束 ===';
    const startIdx = toml.indexOf(startMarker);
    const endIdx = toml.indexOf(endMarker);

    if (startIdx !== -1 && endIdx !== -1) {
      toml = toml.slice(0, startIdx) + toml.slice(endIdx + endMarker.length);
      fs.writeFileSync(configPath, toml, 'utf-8');
    }
  }
}

/** 为 Gemini CLI 安装钩子 */
function installGeminiHooks() {
  const configPaths = toolConfigPaths().gemini;
  let installed = false;

  for (const configPath of configPaths) {
    const dir = path.dirname(configPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    let settings = {};
    if (fs.existsSync(configPath)) {
      try {
        settings = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      } catch (_) {
        settings = {};
      }
    }

    // Gemini CLI 使用与 Claude Code 类似的 hooks 结构
    const stopCmd = buildHookCommand('gemini', 'Stop');
    const notifyCmd = buildHookCommand('gemini', 'idle_prompt');

    const existingHooks = settings.hooks || {};
    const geminiHooks = {
      Stop: [
        {
          matcher: '',
          hooks: [{ type: 'command', command: stopCmd }]
        }
      ],
      Notification: [
        {
          matcher: 'idle_prompt',
          hooks: [{ type: 'command', command: notifyCmd }]
        }
      ]
    };

    // 合并 hooks：追加而非覆盖用户现有钩子
    const mergedHooks = { ...existingHooks };
    for (const [event, smEntries] of Object.entries(geminiHooks)) {
      if (mergedHooks[event] && Array.isArray(mergedHooks[event])) {
        mergedHooks[event] = [...mergedHooks[event], ...smEntries];
      } else {
        mergedHooks[event] = smEntries;
      }
    }
    settings.hooks = mergedHooks;

    fs.writeFileSync(configPath, JSON.stringify(settings, null, 2), 'utf-8');
    installed = true;
  }

  return installed;
}

/** 从 Gemini CLI 配置中移除 hooks */
function uninstallGeminiHooks() {
  // 复用 Claude uninstall 逻辑
  const configPaths = toolConfigPaths().gemini;
  for (const configPath of configPaths) {
    if (!fs.existsSync(configPath)) continue;
    let settings;
    try {
      settings = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch (_) {
      continue;
    }
    if (!settings.hooks) continue;

    ['Stop', 'Notification'].forEach(event => {
      if (settings.hooks[event]) {
        settings.hooks[event] = settings.hooks[event].filter(entry => {
          if (entry.hooks) {
            entry.hooks = entry.hooks.filter(h => {
              const cmd = h.command || '';
              return !cmd.includes('sanmao-notify') && !cmd.includes('notify.sh') && !cmd.includes('notify.ps1');
            });
            return entry.hooks.length > 0;
          }
          return true;
        });
        if (settings.hooks[event].length === 0) {
          delete settings.hooks[event];
        }
      }
    });

    if (Object.keys(settings.hooks).length === 0) delete settings.hooks;
    fs.writeFileSync(configPath, JSON.stringify(settings, null, 2), 'utf-8');
  }
}

/** 安装所有已检测到的工具的钩子 */
function installAllHooks(tools) {
  const results = {};
  if (tools.claude) results.claude = installClaudeHooks();
  if (tools.codex) results.codex = installCodexHooks();
  if (tools.gemini) results.gemini = installGeminiHooks();
  return results;
}

/** 卸载所有工具的钩子 */
function uninstallAllHooks() {
  uninstallClaudeHooks();
  uninstallCodexHooks();
  uninstallGeminiHooks();
}

/** 安装项目级 hooks (Claude Code 项目设置) */
function installProjectHooks(projectDir) {
  const configPath = projectConfigPath(projectDir);
  const dir = path.dirname(configPath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let settings = {};
  if (fs.existsSync(configPath)) {
    try {
      settings = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    } catch (_) {
      settings = {};
    }
  }

  const smHooks = buildClaudeHooks();

  // 合并 hooks：追加而非覆盖现有项目级钩子
  const mergedHooks = { ...(settings.hooks || {}) };
  for (const [event, smEntries] of Object.entries(smHooks)) {
    if (mergedHooks[event] && Array.isArray(mergedHooks[event])) {
      mergedHooks[event] = [...mergedHooks[event], ...smEntries];
    } else {
      mergedHooks[event] = smEntries;
    }
  }
  settings.hooks = mergedHooks;

  fs.writeFileSync(configPath, JSON.stringify(settings, null, 2), 'utf-8');
}

/** 移除项目级 hooks */
function uninstallProjectHooks(projectDir) {
  const configPath = projectConfigPath(projectDir);
  if (!fs.existsSync(configPath)) return;

  let settings;
  try {
    settings = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  } catch (_) {
    return;
  }

  if (!settings.hooks) return;

  ['Stop', 'Notification', 'SubagentStop', 'SubagentStart'].forEach(event => {
    if (settings.hooks[event]) {
      settings.hooks[event] = settings.hooks[event].filter(entry => {
        if (entry.hooks) {
          entry.hooks = entry.hooks.filter(h => {
            const cmd = h.command || '';
            return !cmd.includes('sanmao-notify');
          });
          return entry.hooks.length > 0;
        }
        return true;
      });
      if (settings.hooks[event].length === 0) {
        delete settings.hooks[event];
      }
    }
  });

  if (Object.keys(settings.hooks).length === 0) {
    delete settings.hooks;
  }

  fs.writeFileSync(configPath, JSON.stringify(settings, null, 2), 'utf-8');
}

/** 检测系统中安装了哪些 AI 工具 */
function detectTools() {
  const configPaths = toolConfigPaths();
  const detected = {};

  // 检测 Claude Code
  detected.claude = configPaths.claude.some(p =>
    fs.existsSync(path.dirname(p))
  );

  // 检测 Codex
  detected.codex = configPaths.codex.some(p =>
    fs.existsSync(path.dirname(p))
  );

  // 检测 Gemini CLI
  detected.gemini = configPaths.gemini.some(p =>
    fs.existsSync(path.dirname(p))
  );

  return detected;
}

/** 检查钩子安装状态 */
function checkHookStatus() {
  const configPaths = toolConfigPaths();
  const status = {};

  // 检查 Claude Code
  status.claude = {
    installed: false,
    configPaths: configPaths.claude.filter(p => fs.existsSync(p))
  };
  for (const p of status.claude.configPaths) {
    try {
      const settings = JSON.parse(fs.readFileSync(p, 'utf-8'));
      if (settings.hooks && (settings.hooks.Stop || settings.hooks.Notification)) {
        // 验证是否包含 sanmao-notify 的钩子
        const allHookCommands = [];
        Object.values(settings.hooks).forEach(entries => {
          entries.forEach(entry => {
            if (entry.hooks) {
              entry.hooks.forEach(h => {
                if (h.command) allHookCommands.push(h.command);
              });
            }
          });
        });
        if (allHookCommands.some(cmd => cmd.includes('sanmao-notify'))) {
          status.claude.installed = true;
        }
      }
    } catch (_) { /* ignore */ }
  }

  // 检查 Codex
  status.codex = {
    installed: false,
    configPaths: configPaths.codex.filter(p => fs.existsSync(p))
  };
  for (const p of status.codex.configPaths) {
    try {
      const toml = fs.readFileSync(p, 'utf-8');
      if (toml.includes('Sanmao-Notify')) {
        status.codex.installed = true;
      }
    } catch (_) { /* ignore */ }
  }

  // 检查 Gemini CLI
  status.gemini = {
    installed: false,
    configPaths: configPaths.gemini.filter(p => fs.existsSync(p))
  };
  for (const p of status.gemini.configPaths) {
    try {
      const settings = JSON.parse(fs.readFileSync(p, 'utf-8'));
      if (settings.hooks && (settings.hooks.Stop || settings.hooks.Notification)) {
        const allHookCommands = [];
        Object.values(settings.hooks).forEach(entries => {
          entries.forEach(entry => {
            if (entry.hooks) {
              entry.hooks.forEach(h => {
                if (h.command) allHookCommands.push(h.command);
              });
            }
          });
        });
        if (allHookCommands.some(cmd => cmd.includes('sanmao-notify'))) {
          status.gemini.installed = true;
        }
      }
    } catch (_) { /* ignore */ }
  }

  return status;
}

module.exports = {
  buildClaudeHooks,
  buildHookCommand,
  installClaudeHooks,
  uninstallClaudeHooks,
  installCodexHooks,
  uninstallCodexHooks,
  installGeminiHooks,
  uninstallGeminiHooks,
  installAllHooks,
  uninstallAllHooks,
  installProjectHooks,
  uninstallProjectHooks,
  detectTools,
  checkHookStatus
};
